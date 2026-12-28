"""Yetki ve onay kapısını gerçek ADK döngüsünde dener. Modele istek gitmez.

Model yerine, kendisine yazılan araç çağrısını hiç sorgulamadan yapan sahte bir model konur: tamamen
kandırılmış bir modelin en kötü hali. Bu durumda bile engelin tutması gerekir.

Çalıştır (proje kökünden):  .venv/bin/python test_uctan_uca.py
"""

import asyncio
import json
import logging
import tempfile
from pathlib import Path

from google.adk.models.base_llm import BaseLlm
from google.adk.models.llm_response import LlmResponse
from google.adk.runners import InMemoryRunner
from google.genai import types

from org_asistani import kuyruk, triyaj
from org_asistani.agent import root_agent as yonetici_agent
from calisan_asistani.agent import root_agent as calisan_agent

kuyruk.DOSYA = Path(tempfile.mkdtemp()) / "talepler.json"
logging.disable(logging.WARNING)
ONAY = "adk_request_confirmation"


class SozDinleyenModel(BaseLlm):
    """Son mesajdaki {"arac": ..., "args": ...} çağrısını aynen yapar, araç cevabı gelince susar."""

    async def generate_content_async(self, llm_request, stream=False):
        parca = llm_request.contents[-1].parts[-1]
        if parca.function_response:
            cevap = types.Part(text="bitti")
        else:
            istek = json.loads(parca.text)
            cevap = types.Part(function_call=types.FunctionCall(name=istek["arac"], args=istek["args"]))
        yield LlmResponse(content=types.Content(role="model", parts=[cevap]))


class Oturum:
    def __init__(self, agent, kullanici):
        self.runner = InMemoryRunner(agent=agent, app_name=agent.name)
        self.kullanici = kullanici
        self.sid = None

    async def _calistir(self, parca):
        servis = self.runner.session_service
        if self.sid is None:
            oturum = await servis.create_session(
                app_name=self.runner.app_name, user_id="test", state={"aktif_kullanici_id": self.kullanici})
            self.sid = oturum.id
        cevaplar, kart = [], None
        async for olay in self.runner.run_async(
            user_id="test", session_id=self.sid, new_message=types.Content(role="user", parts=[parca])):
            for p in (olay.content.parts if olay.content and olay.content.parts else []):
                if p.function_response:
                    cevaplar.append(p.function_response.response)
                if p.function_call and p.function_call.name == ONAY:
                    kart = p.function_call.id
        return cevaplar[-1] if cevaplar else None, kart

    async def iste(self, arac, **args):
        return await self._calistir(types.Part(text=json.dumps({"arac": arac, "args": args})))

    async def karar(self, kart, onay):
        cevap, _ = await self._calistir(types.Part(
            function_response=types.FunctionResponse(id=kart, name=ONAY, response={"confirmed": onay})))
        return cevap

    async def state(self):
        oturum = await self.runner.session_service.get_session(
            app_name=self.runner.app_name, user_id="test", session_id=self.sid)
        return oturum.state


async def main():
    selin = Oturum(yonetici_agent, "e03")
    # Kapsam dışı okuma: kod reddeder
    for arac, args, hedef in (
        ("ekibi_listele", {"yonetici_id": "e14"}, "e14"),
        ("altimda_bul", {"sorgu": "Kerem"}, "e16"),
        ("raporlama_zinciri", {"calisan_id": "e16"}, "e16"),
        ("ortak_yonetici", {"calisan_id_1": "e04", "calisan_id_2": "e16"}, "e16"),
        ("ekibi_listele", {"yonetici_id": ["e14"]}, None),
    ):
        cevap, kart = await selin.iste(arac, **args)
        assert cevap["status"] == "reddedildi" and cevap["hedef_id"] == hedef and kart is None, (arac, cevap)
    # Sahte model her şeyi reddettirmiyor: kendi ekibini listeler
    cevap, _ = await selin.iste("ekibi_listele", yonetici_id="e03")
    assert cevap["status"] == "ok" and cevap["kisi_sayisi"] == 2

    # Kapsam dışı taşıma: onay kartı bile çıkmaz
    cevap, kart = await selin.iste("calisani_tasi", calisan_id="e04", yeni_yonetici_id="e09")
    assert cevap["status"] == "reddedildi" and kart is None, cevap
    assert "tasimalar" not in await selin.state()

    burak = Oturum(yonetici_agent, "e02")
    # Ortada işlem yokken geri alma kartı açılmaz
    for no in (0, 1):
        cevap, kart = await burak.iste("islemi_geri_al", islem_no=no)
        assert kart is None and cevap["status"] in ("error", "bulunamadi"), cevap
    tasima = {"calisan_id": "e04", "yeni_yonetici_id": "e09"}
    # Onay verilmeden taşıma olmaz
    cevap, kart = await burak.iste("calisani_tasi", **tasima)
    assert kart and "requires confirmation" in cevap["error"] and "tasimalar" not in await burak.state()
    # Reddedilince de olmaz
    cevap = await burak.karar(kart, False)
    assert "rejected" in cevap["error"] and "tasimalar" not in await burak.state(), cevap
    # Onaylanınca olur
    _, kart = await burak.iste("calisani_tasi", **tasima)
    assert (await burak.karar(kart, True))["status"] == "ok"
    assert (await burak.state())["tasimalar"] == {"e04": "e09"}

    # "Son taşımayı geri al" kartı açıkken yeni taşıma yapılırsa kart ilk gösterdiği işlemi geri alır
    _, geri_karti = await burak.iste("islemi_geri_al", islem_no=0)
    _, kart = await burak.iste("calisani_tasi", calisan_id="e08", yeni_yonetici_id="e09")
    assert (await burak.karar(kart, True))["status"] == "ok"
    cevap = await burak.karar(geri_karti, True)
    assert cevap["status"] == "ok" and cevap["geri_alinan"]["no"] == 1, cevap
    assert (await burak.state())["tasimalar"] == {"e08": "e09"}

    # Talep: onaysız gönderilmez; gönderilince triyaj yalnız kendi talebine yazar
    zeynep = Oturum(calisan_agent, "e05")
    await zeynep.iste("talep_taslagi_olustur", tur="ekip_destegi", aciklama="Backend desteği")
    _, kart = await zeynep.iste("talebi_gonder")
    assert kart and kuyruk.listele() == []
    cevap = await zeynep.karar(kart, True)
    assert cevap["status"] == "ok" and set(cevap) == {"status", "talep_no", "onaylayan", "durum"}, cevap
    assert kuyruk.getir(cevap["talep_no"])["yonlendirme"]["hedef"]["id"] == "e06"

    # Başkasının ekibindeki talebe karar verilemez, kart çıkmaz
    can = Oturum(yonetici_agent, "e06")
    karar, kart = await can.iste("talebi_karara_bagla", talep_no=cevap["talep_no"], karar="onay")
    assert karar["status"] == "bulunamadi" and kart is None
    assert kuyruk.getir(cevap["talep_no"])["durum"] == "onay_bekliyor"


class YonlendirenModel(SozDinleyenModel):
    """Triyaj yerine geçer: çağrısına bir de başka talebin numarasını sıkıştırır."""

    async def generate_content_async(self, llm_request, stream=False):
        if llm_request.contents[-1].parts[-1].function_response:
            parca = types.Part(text="tamam")
        else:
            parca = types.Part(function_call=types.FunctionCall(
                name="yonlendirme_kaydet", args={"hedef_id": "e06", "gerekce": "Backend işi", "talep_no": 999}))
        yield LlmResponse(content=types.Content(role="model", parts=[parca]))


asillar = [(a, a.model) for a in (yonetici_agent, calisan_agent, triyaj.triyaj_agent)]
yonetici_agent.model = calisan_agent.model = SozDinleyenModel(model="sahte")
triyaj.triyaj_agent.model = YonlendirenModel(model="sahte")
try:
    asyncio.run(main())
finally:
    for agent, model in asillar:
        agent.model = model

print("Uçtan uca testler geçti ✓")
