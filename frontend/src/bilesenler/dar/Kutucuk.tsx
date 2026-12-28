// Dar ekranda cevap kutucuğu: yazma alanının üstünden açılır, içeriğine göre biçim alır
// (düşünüyor · kısa cevap · liste · onay · kod engelledi · hata).
import { motion } from "framer-motion";
import { AlertTriangle, ArrowRight, Check, ShieldAlert, ShieldCheck, X } from "lucide-react";
import type { AgacKisi, Islem, JsonNesne, Talep } from "../../api/tipler";
import type { SonTur } from "../../durum/sonTur";
import { idleriAdaCevir } from "../../yardimci/bahset";
import { aciklamaUret } from "../../yardimci/onay";
import type { Kapsam, KisiHaritasi } from "../../yardimci/org";
import { Avatar } from "../Avatar";
import { BahsetmeliMetin } from "../BahsetmeliMetin";
import { MarkdownLite } from "../MarkdownLite";

const ARAC_IS: Record<string, string> = {
  ben_kimim: "Kim olduğuna bakıyor",
  calisan_ara: "Kişiyi arıyor",
  altimda_bul: "Ekibinde arıyor",
  raporlama_zinciri: "Kime bağlı olduğuna bakıyor",
  ekibi_listele: "Ekibe bakıyor",
  departman_agaci: "Departmana bakıyor",
  ortak_yonetici: "Ortak yöneticiyi arıyor",
  calisani_tasi: "Taşımayı hazırlıyor",
  onayimi_bekleyenler: "Taleplere bakıyor",
  ekibimin_talepleri: "Taleplere bakıyor",
  taleplerim: "Taleplere bakıyor",
  bildirimlerim: "Bildirimlere bakıyor",
  islem_gecmisi: "Geçmişe bakıyor",
};

/** Kod neden engelledi? Kapsam dışındaki kişi için sade cümle, diğer kurallarda aracın kendi mesajı. */
function redNedeni(cevap: JsonNesne | undefined, harita: KisiHaritasi, kapsam: Kapsam): string {
  const hedef = typeof cevap?.hedef_id === "string" ? harita.get(cevap.hedef_id) : undefined;
  const onayKurali = typeof cevap?.mesaj === "string" && /karara|onay beklemiyor/.test(cevap.mesaj);
  if (hedef && !onayKurali && !kapsam.kapsam.has(hedef.id)) return `${hedef.ad} senin ekibinde değil.`;
  return typeof cevap?.mesaj === "string" ? cevap.mesaj : "Bu işlem için yetkin yok.";
}

function Dusunuyor({ is }: { is: string }) {
  return (
    <p className="flex items-center gap-3 px-4 pb-4 text-[16px] text-metin-2">
      <span className="flex gap-1" aria-hidden>
        {[0, 1, 2].map((i) => (
          <motion.span key={i} className="h-2 w-2 rounded-full bg-vurgu" animate={{ opacity: [0.25, 1, 0.25] }} transition={{ repeat: Infinity, duration: 1.1, delay: i * 0.16 }} />
        ))}
      </span>
      {is}
    </p>
  );
}

interface Props {
  tur: SonTur;
  calisiyor: boolean;
  harita: KisiHaritasi;
  kapsam: Kapsam;
  aktif: string;
  talepler: Map<number, Talep>;
  islemler: Islem[];
  onayla: (id: string, k: boolean) => void;
  kapat: () => void;
}

export function Kutucuk({ tur, calisiyor, harita, kapsam, aktif, talepler, islemler, onayla, kapat }: Props) {
  const { soru, araclar, onay, red, cevap, hata } = tur;
  const soran = soru.kim ? harita.get(soru.kim) : undefined;
  const bekleyen = onay && onay.karar === null ? onay : null;
  const engellendi = !!red && !bekleyen;
  const sonArac = araclar[araclar.length - 1];

  const satirBasi = (metin: string) => {
    const kisi: AgacKisi | undefined = [...harita.values()].find((k) => metin.replace(/\*/g, "").startsWith(k.ad));
    return kisi ? <Avatar kisi={kisi} boyut={28} /> : null;
  };

  let govde;
  if (bekleyen) {
    const args = bekleyen.orijinal.args ?? {};
    const a = aciklamaUret(bekleyen.orijinal.name, args, harita, aktif, talepler, islemler);
    const kisi = (id: unknown) => (typeof id === "string" ? harita.get(id) : undefined);
    const calisan = bekleyen.orijinal.name === "calisani_tasi" ? kisi(args.calisan_id) : undefined;
    const yeni = kisi(args.yeni_yonetici_id);
    const eski = calisan?.yonetici ? harita.get(calisan.yonetici) : undefined;
    govde = (
      <div className="px-4 pb-4">
        {calisan && yeni ? (
          <>
            <h3 className="text-[18px] font-semibold tracking-tight">{calisan.ad} taşınsın mı?</h3>
            <p className="mt-2 flex items-center gap-2.5 text-[15px]">
              {eski && (
                <span className="flex min-w-0 items-center gap-2 text-metin-2">
                  <Avatar kisi={eski} boyut={28} />
                  <span className="truncate">
                    <span className="sr-only">Şimdiki yönetici: </span>
                    {eski.ad}
                  </span>
                </span>
              )}
              <ArrowRight size={18} className="shrink-0 text-vurgu" aria-hidden />
              <span className="flex min-w-0 items-center gap-2 font-semibold">
                <Avatar kisi={yeni} boyut={28} />
                <span className="truncate">
                  <span className="sr-only">Yeni yönetici: </span>
                  {yeni.ad}
                </span>
              </span>
            </p>
          </>
        ) : (
          <>
            <h3 className="text-[18px] font-semibold tracking-tight">{a.baslik}</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-metin-2">{a.ne}</p>
          </>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            autoFocus
            disabled={calisiyor}
            onClick={() => onayla(bekleyen.anahtar, true)}
            className={`btn h-12 rounded-xl text-[16px] ${a.tehlikeli ? "bg-tehlike text-panel hover:brightness-110" : "btn-birincil"}`}
          >
            <Check size={18} strokeWidth={2.5} aria-hidden /> {a.birincil}
          </button>
          <button type="button" disabled={calisiyor} onClick={() => onayla(bekleyen.anahtar, false)} className="btn btn-ikincil h-12 rounded-xl text-[16px]">
            Vazgeç
          </button>
        </div>
      </div>
    );
  } else {
    const metin = cevap ? idleriAdaCevir(cevap.metin, harita, cevap.akiyor) : "";
    govde = (
      <>
        {engellendi && (
          <div className="mx-4 mb-3 flex items-center gap-3 rounded-xl bg-tehlike-acik px-3 py-2.5 text-tehlike">
            <ShieldAlert size={24} className="shrink-0" aria-hidden />
            <p className="min-w-0 leading-snug">
              <strong className="block text-[16px] font-semibold">Kod engelledi</strong>
              <span className="block text-[15px]">{redNedeni(red.cevap, harita, kapsam)}</span>
            </p>
          </div>
        )}
        {onay && onay.karar !== null && (
          <p className={`mx-4 mb-2 flex items-center gap-2 text-[15px] font-semibold ${onay.karar ? "text-basari" : "text-soluk"}`}>
            {onay.karar ? <Check size={18} strokeWidth={2.75} aria-hidden /> : <X size={18} strokeWidth={2.75} aria-hidden />}
            {onay.karar ? "Onayladın" : "Vazgeçtin"}
          </p>
        )}
        {metin && (
          <div className={`kutucuk-metin px-4 pb-4 text-[16px] ${cevap?.akiyor ? "imlec" : ""}`}>
            <MarkdownLite metin={metin} satirBasi={satirBasi} />
          </div>
        )}
        {hata && (
          <p className="mx-4 mb-4 flex items-start gap-2 text-[15px] text-tehlike">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden />
            <span className="min-w-0 break-words">{/429|RESOURCE_EXHAUSTED|quota/i.test(hata.metin) ? "Modelin kullanım kotası doldu. Biraz sonra yeniden dene." : hata.metin}</span>
          </p>
        )}
        {!metin && !hata && calisiyor && <Dusunuyor is={(sonArac && sonArac.durum === "calisiyor" && ARAC_IS[sonArac.ad]) || (engellendi ? "Cevabını yazıyor" : "Düşünüyor")} />}
      </>
    );
  }

  return (
    <motion.section
      aria-label="Asistanın cevabı"
      initial={{ opacity: 0, y: 24, scaleY: 0.9 }}
      animate={{ opacity: 1, y: 0, scaleY: 1 }}
      exit={{ opacity: 0, y: 16, scaleY: 0.94 }}
      transition={{ type: "spring", stiffness: 340, damping: 32 }}
      className={`origin-bottom overflow-hidden rounded-[20px] border bg-panel shadow-buyuk ${bekleyen ? "border-vurgu" : engellendi ? "border-tehlike" : "border-cizgi-guclu"}`}
    >
      {/* Soru: kim yazdı, ne istedi */}
      <div className="flex items-start gap-2.5 pt-1 pr-1 pl-4">
        {soran && (
          <span className="mt-2.5">
            <Avatar kisi={soran} boyut={26} />
          </span>
        )}
        <p className="min-w-0 flex-1 py-3 text-[14.5px] leading-snug text-metin-2">
          {soran && <span className="sr-only">{soran.ad} yazdı: </span>}
          <BahsetmeliMetin metin={soru.metin} bahsedilen={soru.bahsedilen} sinif="font-semibold text-vurgu" />
        </p>
        {bekleyen ? (
          <span className="mt-3 mr-3 flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-vurgu">
            <ShieldCheck size={16} aria-hidden /> Onayın gerekiyor
          </span>
        ) : (
          <button type="button" onClick={kapat} aria-label="Cevabı kapat" className="btn btn-hayalet btn-ikon h-11 w-11 shrink-0">
            <X size={18} />
          </button>
        )}
      </div>
      <div className="max-h-[38dvh] overflow-y-auto overscroll-contain" aria-live="polite" aria-busy={calisiyor}>
        {govde}
      </div>
    </motion.section>
  );
}
