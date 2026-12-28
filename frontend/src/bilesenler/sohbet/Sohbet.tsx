// Sohbet paneli (geniş ekran): başlık, mesajlar, okurken zıplamayan otomatik kaydırma, yazma alanı.
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowUp, RotateCcw, Route, Sparkles } from "lucide-react";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { AgacKisi, AgentAdi, Islem, Talep } from "../../api/tipler";
import type { SohbetOgesi } from "../../durum/sohbet";
import type { TaslakApi } from "../../durum/useTaslak";
import { AGENT_BILGI } from "../../yardimci/agentBilgi";
import type { Bahsedilen } from "../../yardimci/bahset";
import type { KisiHaritasi } from "../../yardimci/org";
import { YazmaAlani } from "../YazmaAlani";
import { AjanAvatari, Mesajlar } from "./Mesajlar";

interface Props {
  agent: AgentAdi;
  sohbet: SohbetOgesi[];
  calisiyor: boolean;
  hazir: boolean;
  harita: KisiHaritasi;
  aktif: string;
  talepler: Map<number, Talep>;
  /** v4: işlem geçmişi (geri alma onay kartında hangi taşımanın çevrileceğini göstermek için). */
  islemler?: Islem[];
  gonder: (m: string, bahsedilen: Bahsedilen[]) => void;
  taslak: TaslakApi;
  /** "@" ile önerilecek kişiler. */
  kisiler: AgacKisi[];
  onayla: (id: string, k: boolean) => void;
  yeniOturum: () => void;
  /** Boş sohbette gösterilen hazır sorular. */
  oneriler: string[];
  dusunceAcik: boolean;
  dusunceDegistir: () => void;
}

export function Sohbet({ agent, sohbet, calisiyor, hazir, harita, aktif, talepler, islemler = [], gonder, taslak, kisiler, onayla, yeniOturum, oneriler, dusunceAcik, dusunceDegistir }: Props) {
  const kaydirici = useRef<HTMLDivElement>(null);
  const alttaRef = useRef(true);
  const [yeniVar, setYeniVar] = useState(false);
  const bekleyenOnay = sohbet.some((o) => o.tur === "onay" && o.karar === null);

  const enAlta = useCallback((yumusak = false) => {
    const el = kaydirici.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: yumusak ? "smooth" : "auto" });
    setYeniVar(false);
  }, []);

  // Kullanıcı alttaysa takip et; yukarıda okuyorsa zıplatma, "yeni mesaj" düğmesi göster.
  useLayoutEffect(() => {
    if (alttaRef.current) enAlta(false);
    else setYeniVar(true);
  }, [sohbet, calisiyor, enAlta]);

  const kaydirildi = () => {
    const el = kaydirici.current;
    if (!el) return;
    alttaRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 64;
    if (alttaRef.current) setYeniVar(false);
  };

  const kapali = calisiyor || !hazir || bekleyenOnay;
  const yolla = (metin: string, bahsedilen: Bahsedilen[] = []) => {
    if (!metin.trim() || kapali) return;
    alttaRef.current = true;
    gonder(metin, bahsedilen);
  };

  const bilgi = AGENT_BILGI[agent];
  return (
    <section aria-label="Sohbet" className="kart flex h-full min-h-0 flex-col overflow-hidden">
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-cizgi px-4">
        <AjanAvatari agent={agent} boyut={26} />
        <div className="min-w-0 leading-tight">
          <p className="truncate text-[13.5px] font-semibold">{bilgi.ad}</p>
          <p className="truncate font-mono text-[11px] text-soluk">{agent}</p>
        </div>
        <button
          type="button"
          aria-expanded={dusunceAcik}
          aria-controls="dusunce"
          onClick={dusunceDegistir}
          className={`btn btn-sm ml-auto ${dusunceAcik ? "bg-vurgu-acik text-vurgu" : "btn-hayalet"}`}
          title="Son mesajda ajanın hangi aracı neden çağırdığını adım adım göster"
        >
          <Route size={14} aria-hidden /> Nasıl düşündü?
        </button>
        <button type="button" onClick={yeniOturum} disabled={calisiyor} className="btn btn-hayalet btn-sm" title="Bu agent için yeni oturum başlat">
          <RotateCcw size={14} /> <span className="hidden sm:inline">Yeni oturum</span>
        </button>
      </header>

      <div className="relative min-h-0 flex-1">
        <div ref={kaydirici} onScroll={kaydirildi} className="h-full overflow-y-auto px-4 py-5" aria-live="polite" aria-busy={calisiyor}>
          {sohbet.length === 0 && (
            <div className="mx-auto mt-8 flex max-w-sm flex-col items-center text-center">
              <AjanAvatari agent={agent} boyut={44} />
              <p className="mt-3 text-[15px] font-semibold">{bilgi.ad}</p>
              <p className="mt-1 text-[13px] text-soluk">Ne yapmak istersin? Bir öneri seç ya da aşağıya yaz.</p>
              <div className="mt-5 grid w-full gap-2">
                {oneriler.map((o) => (
                  <button
                    key={o}
                    type="button"
                    disabled={calisiyor || !hazir}
                    onClick={() => yolla(o)}
                    className="group flex items-center gap-3 rounded-xl border border-cizgi bg-panel px-3.5 py-2.5 text-left text-[13.5px] shadow-yumusak transition-colors hover:border-cizgi-guclu hover:bg-hover disabled:opacity-50"
                  >
                    <Sparkles size={14} className="shrink-0 text-vurgu" aria-hidden />
                    <span className="flex-1">{o}</span>
                    <ArrowUp size={14} className="rotate-45 text-soluk opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
                  </button>
                ))}
              </div>
            </div>
          )}

          <Mesajlar agent={agent} sohbet={sohbet} calisiyor={calisiyor} harita={harita} aktif={aktif} talepler={talepler} islemler={islemler} onayla={onayla} />
        </div>

        <AnimatePresence>
          {yeniVar && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              onClick={() => {
                alttaRef.current = true;
                enAlta(true);
              }}
              className="btn btn-ikincil btn-sm absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full shadow-buyuk"
            >
              <ArrowDown size={14} /> Yeni mesajlar
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <div className="shrink-0 border-t border-cizgi p-3">
        <YazmaAlani
          taslak={taslak}
          kisiler={kisiler}
          kapali={kapali}
          gonder={yolla}
          yerTutucu={bekleyenOnay ? "Önce yukarıdaki karar kartını yanıtla…" : !hazir ? "Bağlantı kontrol ediliyor…" : `${bilgi.kisa} asistanına yaz…`}
        />
        <p className="mt-1.5 hidden px-1 text-[11px] text-soluk sm:block">Enter gönderir · Shift + Enter yeni satır · @ ile kişi ekle</p>
      </div>
    </section>
  );
}
