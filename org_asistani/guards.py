"""Callback'ler: agent ve tool'lar çalışmadan önce devreye giren kontrol noktaları.

Yetki kontrolü modele bırakılmıyor. Model kuralı unutsa bile callback tool'u
çalıştırmadan engelliyor.

Kapsam kuralı:
    kapsam  = aktif kullanıcı + bütün alt ağacı       (üzerinde işlem yapabilir)
    görünür = kapsam + kendi yukarı zinciri            (kendi yöneticilerini bilir)

Sıra: önce before_tool_callback çalışır; geçerse onaylı tool'larda ADK kullanıcıya
onay kartı gösterir (require_confirmation); kullanıcı onaylarsa tool çalışır.
"""

import os
from typing import Any, Optional

from google.adk.agents.callback_context import CallbackContext
from google.adk.tools.base_tool import BaseTool
from google.adk.tools.tool_context import ToolContext

from . import kuyruk, org, oturum

VARSAYILAN_KULLANICI = os.getenv("DEMO_KULLANICI", "e02")  # Teknoloji Direktörü


# Kimseyi hedef almayan araçlar: ya aktif kullanıcının kendi verisini döner ya da görünürlüğü kendi süzer.
# Burada olmayan ve aşağıda kuralı da yazılmamış bir araç çalışmaz; yeni araç ekleyen kuralını da yazmak zorunda.
DENETIMSIZ_ARACLAR = frozenset({
    "ben_kimim",
    "calisan_ara",
    "departman_agaci",
    "onayimi_bekleyenler",
    "ekibimin_talepleri",
    "bildirimlerim",
    "islem_gecmisi",
})

METIN_ARGUMANLARI = ("sorgu", "calisan_id", "yonetici_id", "yeni_yonetici_id", "calisan_id_1", "calisan_id_2", "departman_id")


def oturumu_hazirla(callback_context: CallbackContext) -> None:
    """before_agent_callback: her turda varsayılan kullanıcıyı, güncel ağacı ve talep özetini state'e yazar."""
    oturum.hazirla(callback_context.state, VARSAYILAN_KULLANICI)
    return None


def _reddet(mesaj: str, hedef_id: str | None = None) -> dict:
    return {"status": "reddedildi", "mesaj": mesaj, "hedef_id": hedef_id}


def _geri_alma_kartini_sabitle(tool_context: ToolContext) -> int:
    """"Son taşımayı geri al" kartı hangi işlem için açıldıysa onun numarası (0 = geri alınacak taşıma yok).

    ADK onaydan sonra aynı çağrıyı baştan çalıştırır. Numara saklanmazsa kart açıkken yapılan başka bir
    taşıma "son" olur ve kullanıcı görmediği işlemi onaylamış sayılır.
    """
    state = tool_context.state
    cagri = getattr(tool_context, "function_call_id", None)
    kartlar = state.get("geri_al_kartlari") or {}
    if cagri in kartlar:
        return kartlar[cagri]
    islem = oturum.geri_alinacak_islem(state)
    if islem is None:
        return 0
    if cagri:
        state["geri_al_kartlari"] = {**kartlar, cagri: islem["no"]}
    return islem["no"]


def yetki_kontrolu(tool: BaseTool, args: dict[str, Any], tool_context: ToolContext) -> Optional[dict]:
    """before_tool_callback. dict dönerse tool hiç çalışmaz, model bu dict'i sonuç olarak görür.

    Var olmayan id'ler burada engellenmez; tool kendisi "bulunamadi" döner.
    """
    kisiler = oturum.kisiler(tool_context.state)
    aktif = oturum.aktif_kullanici(tool_context.state)
    kapsam = org.kapsam(aktif, kisiler)
    gorunur = org.gorunur(aktif, kisiler)

    def disarida(cid: str, kume: set[str]) -> bool:
        return cid in kisiler and cid not in kume

    # Model bazen metin yerine liste gönderiyor; kimliği çözülemeyen istek araca ulaşmasın.
    if any(ad in args and not isinstance(args[ad], str) for ad in METIN_ARGUMANLARI):
        return _reddet("Kişi, departman ve arama değerleri metin olmalı.")

    if tool.name in DENETIMSIZ_ARACLAR:
        return None

    if tool.name == "altimda_bul":
        altimdakiler, disaridakiler = org.altinda_ara(args.get("sorgu", ""), aktif, kisiler)
        if disaridakiler and not altimdakiler:
            return _reddet(
                "Bu kişi sizin alt ekibinizde değil. Sadece kendi altınızdaki kişilere yol çizebilirsiniz.",
                disaridakiler[0] if len(disaridakiler) == 1 else None,
            )

    elif tool.name == "ekibi_listele":
        hedef = args.get("yonetici_id", "")
        if disarida(hedef, kapsam):
            return _reddet("Sadece kendi ekibinizin ve alt ekiplerinizin listesini görebilirsiniz.", hedef)

    elif tool.name == "raporlama_zinciri":
        hedef = args.get("calisan_id", "")
        if disarida(hedef, gorunur):
            return _reddet("Bu kişi sizin görebildiğiniz alanda değil (alt ekibiniz ya da kendi yöneticileriniz).", hedef)

    elif tool.name == "ortak_yonetici":
        for hedef in (args.get("calisan_id_1", ""), args.get("calisan_id_2", "")):
            if disarida(hedef, kapsam):
                return _reddet("Ortak yönetici sadece kendi alt ekibinizdeki kişiler için sorulabilir.", hedef)

    elif tool.name == "calisani_tasi":
        calisan, yeni = args.get("calisan_id", ""), args.get("yeni_yonetici_id", "")
        if calisan == aktif:
            return _reddet("Kendinizi taşıyamazsınız; bunu sizin yöneticiniz yapabilir.", calisan)
        for hedef in (calisan, yeni):
            if disarida(hedef, kapsam):
                return _reddet(
                    "Sadece kendi alt ekibinizdeki kişileri, yine kendi alt ekibinizdeki birinin altına taşıyabilirsiniz.",
                    hedef,
                )

    elif tool.name == "islemi_geri_al":
        # Hedef kayıt state'ten çözülür (0 = geri alınmamış en son taşıma).
        try:
            islem_no = int(args.get("islem_no") or 0)
        except (TypeError, ValueError):
            islem_no = 0
        if not islem_no:
            islem_no = args["islem_no"] = _geri_alma_kartini_sabitle(tool_context)
        islem = oturum.geri_alinacak_islem(tool_context.state, islem_no)
        if islem is None:
            # Hedefi olmayan kart açılmaz: açık beklerken yapılan bir taşıma sonradan hedefi olurdu.
            return oturum.geri_alinacak_yok(islem_no)
        for kisi in (islem.get("kisi"), islem.get("eski_yonetici")):
            if kisi and disarida(kisi["id"], kapsam):
                return _reddet(
                    "Sadece kendi alt ekibinizdeki kişilerle ilgili taşımaları geri alabilirsiniz.", kisi["id"]
                )

    elif tool.name == "talebi_karara_bagla":
        # Kararı sadece talebin onaylayanı verebilir (onaylayan, gönderilirken ağaçtan hesaplandı).
        talep = kuyruk.getir(args.get("talep_no", -1))
        # Ekibi dışındaki talep de "yok" cevabı alır: numara deneyerek kimin kime bağlı olduğu öğrenilmesin.
        if talep is None or (aktif != talep["onaylayan"]["id"] and talep["sahip"]["id"] not in kapsam):
            return {"status": "bulunamadi", "mesaj": "Böyle bir talep yok."}
        onaylayan = talep["onaylayan"]
        if aktif != onaylayan["id"]:
            return _reddet(f"Bu talebi sadece onaylayanı ({onaylayan['ad']}) karara bağlayabilir.", onaylayan["id"])
        if talep["durum"] != "onay_bekliyor":
            return _reddet(f"Bu talep onay beklemiyor (durum: {talep['durum']}).", onaylayan["id"])

    else:
        return _reddet(f"{tool.name} için yetki kuralı tanımlı değil.")

    return None
