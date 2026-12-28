// Mesaj listesi: balonlar, tur başına gruplanmış araç çipleri, karar kartı, yazıyor göstergesi.
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle } from "lucide-react";
import { useMemo } from "react";
import type { Islem, Talep } from "../../api/tipler";
import type { SohbetOgesi } from "../../durum/sohbet";
import type { AgentAdi } from "../../icerik/tipler";
import { AGENT_BILGI } from "../../yardimci/agentBilgi";
import { idleriAdaCevir } from "../../yardimci/bahset";
import type { KisiHaritasi } from "../../yardimci/org";
import { BahsetmeliMetin } from "../BahsetmeliMetin";
import { MarkdownLite } from "../MarkdownLite";
import { AracGrubu } from "./AracGrubu";
import { OnayKarti } from "./OnayKarti";

type AracOgesi = Extract<SohbetOgesi, { tur: "arac" }>;
type Blok = { tur: "oge"; oge: Exclude<SohbetOgesi, AracOgesi> } | { tur: "araclar"; anahtar: string; araclar: AracOgesi[] };

/** Ardışık araç öğelerini tek grupta toplar. */
function bloklara(sohbet: SohbetOgesi[]): Blok[] {
  const bloklar: Blok[] = [];
  for (const o of sohbet) {
    const son = bloklar[bloklar.length - 1];
    if (o.tur === "arac") {
      if (son?.tur === "araclar") son.araclar.push(o);
      else bloklar.push({ tur: "araclar", anahtar: `g-${o.anahtar}`, araclar: [o] });
    } else bloklar.push({ tur: "oge", oge: o });
  }
  return bloklar;
}

export function AjanAvatari({ agent, boyut = 28 }: { agent: AgentAdi; boyut?: number }) {
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-[9px] border border-cizgi bg-panel shadow-yumusak"
      style={{ width: boyut, height: boyut, fontSize: boyut * 0.5 }}
    >
      {AGENT_BILGI[agent].ikon}
    </span>
  );
}

function Yaziyor({ agent }: { agent: AgentAdi }) {
  return (
    <div className="flex items-end gap-3" aria-label="Ajan yazıyor">
      <AjanAvatari agent={agent} />
      <div className="flex h-9 items-center gap-1 rounded-2xl rounded-bl-md bg-notr-acik px-4">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="h-1.5 w-1.5 rounded-full bg-soluk"
            animate={{ y: [0, -3, 0], opacity: [0.4, 1, 0.4] }}
            transition={{ repeat: Infinity, duration: 1, delay: i * 0.14, ease: "easeInOut" }}
          />
        ))}
      </div>
    </div>
  );
}

export interface MesajlarProps {
  agent: AgentAdi;
  sohbet: SohbetOgesi[];
  calisiyor: boolean;
  harita: KisiHaritasi;
  aktif: string;
  talepler: Map<number, Talep>;
  /** v4: işlem geçmişi (geri alma onay kartında hangi taşımanın çevrileceğini göstermek için). */
  islemler?: Islem[];
  onayla: (id: string, k: boolean) => void;
}

export function Mesajlar({ agent, sohbet, calisiyor, harita, aktif, talepler, islemler = [], onayla }: MesajlarProps) {
  const bloklar = useMemo(() => bloklara(sohbet), [sohbet]);
  const sonOge = sohbet[sohbet.length - 1];
  const akiyor = sonOge?.tur === "asistan" && sonOge.akiyor;
  return (
      <div className="space-y-4">
        <AnimatePresence initial={false}>
          {bloklar.map((b) => {
            if (b.tur === "araclar") {
              return (
                <motion.div key={b.anahtar} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
                  <AracGrubu araclar={b.araclar} harita={harita} />
                </motion.div>
              );
            }
            const o = b.oge;
            return (
              <motion.div key={o.anahtar} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
                {o.tur === "kullanici" && (
                  <div className="flex justify-end">
                    <div className="max-w-[82%] rounded-2xl rounded-br-md bg-vurgu px-3.5 py-2 text-[14px] leading-relaxed whitespace-pre-wrap text-vurgu-metin shadow-yumusak"><BahsetmeliMetin metin={o.metin} bahsedilen={o.bahsedilen} /></div>
                  </div>
                )}
                {o.tur === "asistan" && (
                  <div className="flex items-start gap-3">
                    <AjanAvatari agent={agent} />
                    <div className={`max-w-[88%] min-w-0 rounded-2xl rounded-tl-md bg-notr-acik px-3.5 py-2.5 text-[14px] ${o.akiyor ? "imlec" : ""}`}>
                      <MarkdownLite metin={idleriAdaCevir(o.metin, harita, o.akiyor)} />
                    </div>
                  </div>
                )}
                {o.tur === "onay" && <OnayKarti oge={o} harita={harita} aktif={aktif} talepler={talepler} islemler={islemler} calisiyor={calisiyor} onayla={onayla} />}
                {o.tur === "hata" && (
                  <div role="alert" className="ml-10 flex items-start gap-2 rounded-xl border border-tehlike/30 bg-tehlike-acik px-3 py-2 text-[13px] text-tehlike">
                    <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden /> <span className="min-w-0 break-words">{o.metin}</span>
                  </div>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
        {calisiyor && !akiyor && <Yaziyor agent={agent} />}
      </div>
  );
}
