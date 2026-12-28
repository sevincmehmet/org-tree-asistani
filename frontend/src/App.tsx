import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Network, X } from "lucide-react";
import { useMemo, useState } from "react";
import { DarDuzen } from "./bilesenler/dar/DarDuzen";
import { DusunceCizelgesi } from "./bilesenler/DusunceCizelgesi";
import { PanelSeridi } from "./bilesenler/PanelSeridi";
import { SagPanel } from "./bilesenler/SagPanel";
import { Sohbet } from "./bilesenler/sohbet/Sohbet";
import { UstBar } from "./bilesenler/UstBar";
import { useAgacGorunumu } from "./durum/useAgacGorunumu";
import { useAjan } from "./durum/useAjan";
import { useTaslak } from "./durum/useTaslak";
import { VARSAYILAN_AGAC } from "./veri/org";
import { gorunurAgac } from "./yardimci/agacGorunum";
import { islemGecmisiOku } from "./yardimci/islem";
import { agacOku, haritala, kapsamHesapla } from "./yardimci/org";
import { ORNEK_SORULAR } from "./yardimci/ornekSorular";
import { ozetiBirlestir, talepOzetiOku } from "./yardimci/talep";
import { useMedya } from "./yardimci/useMedya";
import { useSagPanel } from "./yardimci/useSagPanel";
import { useTema } from "./yardimci/useTema";

export default function App() {
  const api = useAjan();
  const { tema, degistir } = useTema();
  const [bannerKapali, setBannerKapali] = useState(false);
  const [dusunceAcik, setDusunceAcik] = useState(false);
  const sagPanel = useSagPanel();

  const agac = useMemo(() => agacOku(api.aktif.state) ?? VARSAYILAN_AGAC, [api.aktif.state]);
  const harita = useMemo(() => haritala(agac), [agac]);
  const aktifKullanici = String(api.aktif.state.aktif_kullanici_id ?? "e02");
  const g = useAgacGorunumu(agac, aktifKullanici, api.efekt);

  const ozetHam = useMemo(() => talepOzetiOku(api.aktif.state), [api.aktif.state]);
  const ozet = useMemo(() => ozetiBirlestir(ozetHam, api.aktif.sohbet), [ozetHam, api.aktif.sohbet]);
  const islemler = useMemo(() => islemGecmisiOku(api.aktif.state), [api.aktif.state]);
  const taslak = useTaslak();
  const genis = useMedya("(min-width: 1024px)");
  // "@" ile yalnız ağaçta açık duran kartlar ve kendi ekibim önerilir; kapalı dallardaki adlar buradan sızmasın.
  const onerilenler = useMemo(() => {
    const { kapsam } = kapsamHesapla(agac, aktifKullanici);
    const gorunen = new Set(gorunurAgac(agac, g.semaAcik).map((k) => k.id));
    return agac.filter((k) => k.id !== aktifKullanici && (gorunen.has(k.id) || kapsam.has(k.id)));
  }, [agac, aktifKullanici, g.semaAcik]);
  const bekleyenSayi = ozet.onayimi_bekleyenler.filter((t) => t.durum === "onay_bekliyor").length;

  return (
    <div className="flex h-dvh flex-col">
      {genis && (
        <UstBar
          aktifAgent={api.aktifAgent}
          agentSec={api.agentSec}
          kisiler={agac}
          aktifKullanici={aktifKullanici}
          kullaniciDegistir={(id) => void api.kullaniciDegistir(id)}
          yeniOturum={() => void api.yeniOturum()}
          calisiyor={api.calisiyor}
          baglanti={api.baglanti}
          mock={api.mock}
          tema={tema}
          temaDegistir={degistir}
        />
      )}

      <AnimatePresence>
        {api.otomatikMock && !bannerKapali && (
          <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="shrink-0 overflow-hidden border-b border-uyari/20 bg-uyari-acik text-[13px] text-uyari" role="status">
            <div className="flex items-center gap-2.5 px-4 py-2">
              <AlertTriangle size={15} className="shrink-0" aria-hidden />
              <span className="min-w-0">
                ADK sunucusuna ulaşılamadı, <strong>mock moda</strong> geçildi: olaylar tarayıcıda senaryodan üretiliyor. Gerçek ajan için backend'i başlatıp sayfayı yenile.
              </span>
              <button type="button" onClick={() => setBannerKapali(true)} className="btn btn-hayalet btn-ikon ml-auto h-7 w-7 shrink-0 text-uyari" aria-label="Uyarıyı kapat">
                <X size={15} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {genis ? (
        <main
          className={`grid min-h-0 flex-1 gap-3 p-3 ${sagPanel.acik ? "grid-cols-[minmax(380px,0.8fr)_minmax(0,1.35fr)]" : "grid-cols-[minmax(0,1fr)_44px]"} ${dusunceAcik ? "grid-rows-[minmax(0,1fr)_auto]" : "grid-rows-[minmax(0,1fr)]"}`}
        >
          <Sohbet
            agent={api.aktifAgent}
            sohbet={api.aktif.sohbet}
            calisiyor={api.calisiyor}
            hazir={api.baglanti !== "kontrol"}
            harita={harita}
            aktif={aktifKullanici}
            talepler={ozet.hepsi}
            islemler={islemler}
            gonder={(m, b) => void api.gonder(m, undefined, b)}
            taslak={taslak}
            kisiler={onerilenler}
            onayla={(id, k) => void api.onayla(id, k)}
            yeniOturum={() => void api.yeniOturum()}
            oneriler={ORNEK_SORULAR[api.aktifAgent]}
            dusunceAcik={dusunceAcik}
            dusunceDegistir={() => setDusunceAcik((a) => !a)}
          />

          <div className={sagPanel.acik ? "min-h-0" : "hidden"}>
            <SagPanel api={api} agac={agac} aktif={aktifKullanici} harita={harita} g={g} ozet={ozet} ozetVar={!!ozetHam} daralt={() => sagPanel.degistir(false)} />
          </div>
          {!sagPanel.acik && <PanelSeridi etiket="Ağaç ve talepler" Ikon={Network} rozet={bekleyenSayi} ac={() => sagPanel.degistir(true)} />}

          {dusunceAcik && (
            <div id="dusunce" className="col-span-2 min-w-0">
              <DusunceCizelgesi olaylar={api.aktif.turOlaylari} calisiyor={api.calisiyor} />
            </div>
          )}
        </main>
      ) : (
        <DarDuzen
          api={api}
          tema={tema}
          temaDegistir={degistir}
          agac={agac}
          harita={harita}
          aktif={aktifKullanici}
          g={g}
          ozet={ozet}
          ozetVar={!!ozetHam}
          islemler={islemler}
          taslak={taslak}
          kisiler={onerilenler}
        />
      )}
    </div>
  );
}
