// İnsan onayı (HITL) karar kartı: ne olacak, kimi etkiler, Onayla (birincil) / Reddet (ikincil).
import { motion } from "framer-motion";
import { Check, ChevronRight, ShieldCheck, X } from "lucide-react";
import { useState } from "react";
import type { AgacKisi, Islem, Talep } from "../../api/tipler";
import type { SohbetOgesi } from "../../durum/sohbet";
import { aciklamaUret } from "../../yardimci/onay";
import { degerGoster, type KisiHaritasi } from "../../yardimci/org";
import { Avatar } from "../Avatar";

type OnayOgesi = Extract<SohbetOgesi, { tur: "onay" }>;

interface Props {
  oge: OnayOgesi;
  harita: KisiHaritasi;
  aktif: string;
  talepler: Map<number, Talep>;
  islemler?: Islem[];
  calisiyor: boolean;
  onayla: (id: string, k: boolean) => void;
}

export function OnayKarti({ oge, harita, aktif, talepler, islemler = [], calisiyor, onayla }: Props) {
  const [ayrinti, setAyrinti] = useState(false);
  const args = oge.orijinal.args ?? {};
  const a = aciklamaUret(oge.orijinal.name, args, harita, aktif, talepler, islemler);
  const bekliyor = oge.karar === null;

  if (!bekliyor) {
    return (
      <div className="flex justify-start pl-10">
        <span className={`cip h-7 px-3 text-[12.5px] ${oge.karar ? "bg-basari-acik text-basari" : "bg-notr-acik text-soluk"}`}>
          {oge.karar ? <Check size={13} strokeWidth={2.5} /> : <X size={13} strokeWidth={2.5} />}
          {a.kisa} · {oge.karar ? "onayladın" : "reddettin"}
        </span>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
      className="ml-10 overflow-hidden rounded-2xl border border-uyari/35 bg-panel shadow-buyuk"
      role="group"
      aria-label="Onay isteği"
    >
      <div className="flex items-center gap-2 border-b border-uyari/20 bg-uyari-acik px-4 py-2 text-xs font-semibold text-uyari">
        <ShieldCheck size={14} aria-hidden /> Kararını bekliyor · insan onayı
      </div>
      <div className="p-4">
        <h4 className="text-[15px] font-semibold tracking-tight">{a.baslik}</h4>
        <p className="mt-1 text-[13px] leading-relaxed text-metin-2">{a.ne}</p>

        {a.etkilenen.length > 0 && (
          <div className="mt-3">
            <p className="baslik-kucuk mb-1.5">Etkilenenler</p>
            <ul className="flex flex-wrap gap-1.5">
              {a.etkilenen.map(({ id, rol }) => {
                const kisi: AgacKisi | undefined = harita.get(id);
                if (!kisi) return null;
                return (
                  <li key={`${id}-${rol}`} className="flex items-center gap-2 rounded-full border border-cizgi bg-panel-2 py-0.5 pr-2.5 pl-0.5">
                    <Avatar kisi={kisi} boyut={22} />
                    <span className="text-xs font-medium">{kisi.ad}</span>
                    <span className="text-[11px] text-soluk">{rol}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <button type="button" aria-expanded={ayrinti} onClick={() => setAyrinti((x) => !x)} className="mt-3 flex items-center gap-1 text-xs text-soluk hover:text-metin">
          <ChevronRight size={13} className={`transition-transform ${ayrinti ? "rotate-90" : ""}`} aria-hidden />
          Teknik ayrıntı
        </button>
        {ayrinti && (
          <div className="mt-2 rounded-lg bg-panel-2 p-3 font-mono text-[11.5px] leading-relaxed">
            <p>
              <span className="text-soluk">tool</span> {oge.orijinal.name}
            </p>
            {Object.entries(args).map(([k, v]) => (
              <p key={k}>
                <span className="text-soluk">{k}</span> {degerGoster(v, harita)}
              </p>
            ))}
            {oge.ipucu && <p className="mt-1 font-sans text-soluk">{oge.ipucu}</p>}
          </div>
        )}

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            autoFocus
            disabled={calisiyor}
            onClick={() => onayla(oge.anahtar, true)}
            className={`btn ${a.tehlikeli ? "bg-tehlike text-panel hover:brightness-110" : "btn-birincil"}`}
          >
            <Check size={15} strokeWidth={2.5} /> {a.birincil}
          </button>
          <button type="button" disabled={calisiyor} onClick={() => onayla(oge.anahtar, false)} className="btn btn-ikincil">
            {a.tehlikeli ? "Vazgeç" : "Reddet"}
          </button>
          <span className="ml-auto hidden text-[11px] text-soluk sm:inline">Onay vermezsen araç çalışmaz</span>
        </div>
      </div>
    </motion.div>
  );
}
