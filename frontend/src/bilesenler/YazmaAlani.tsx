// Yazma alanı: "@" ile kişi önerir, etiketleri çip gibi gösterir. Hem geniş sohbet hem dar ekran kullanır.
import { ArrowUp } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import type { AgacKisi } from "../api/tipler";
import type { TaslakApi } from "../durum/useTaslak";
import { parcala, yazilanSorgu, type Bahsedilen } from "../yardimci/bahset";
import { Avatar } from "./Avatar";

interface Props {
  taslak: TaslakApi;
  /** "@" listesinde önerilecek kişiler: yalnız ağaçta zaten görünenler. */
  kisiler: AgacKisi[];
  gonder: (metin: string, bahsedilen: Bahsedilen[]) => void;
  kapali: boolean;
  yerTutucu: string;
  buyuk?: boolean;
  /** Yazma kutusunun solundaki düğme (dar ekranda geçmiş). */
  sol?: ReactNode;
}

const sadelestir = (s: string) => s.toLocaleLowerCase("tr");

export function YazmaAlani({ taslak, kisiler, gonder, kapali, yerTutucu, buyuk, sol }: Props) {
  const girdi = useRef<HTMLTextAreaElement>(null);
  const ayna = useRef<HTMLDivElement>(null);
  const listeId = useId();
  const [sorgu, setSorgu] = useState<{ bas: number; sorgu: string } | null>(null);
  const [secili, setSecili] = useState(0);

  const oneriler = sorgu
    ? kisiler
        .filter((k) => {
          const q = sadelestir(sorgu.sorgu);
          return sadelestir(k.ad).startsWith(q) || sadelestir(k.ad).split(" ").some((p) => p.startsWith(q));
        })
        .slice(0, 5)
    : [];
  const acik = oneriler.length > 0 && !kapali;
  const vurgulu = Math.min(secili, oneriler.length - 1);

  // Yükseklik içeriğe göre (en fazla ~5 satır); ayna aynı kaydırmayı izler.
  useLayoutEffect(() => {
    const el = girdi.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
    const h = taslak.hedefImleciAl();
    if (h !== null) {
      // Dokunmatikte karta dokununca klavye açılıp ağacı örtmesin.
      if (document.activeElement === el || !window.matchMedia("(pointer: coarse)").matches) el.focus();
      el.setSelectionRange(h, h);
    }
    if (ayna.current) ayna.current.scrollTop = el.scrollTop;
  }, [taslak]);

  const sorguyuOku = (el: HTMLTextAreaElement) => {
    taslak.imlecYaz(el.selectionStart);
    const s = el.selectionStart === el.selectionEnd ? yazilanSorgu(el.value, el.selectionStart) : null;
    if (sorgu?.bas === s?.bas && sorgu?.sorgu === s?.sorgu) return;
    setSorgu(s);
    setSecili(0);
  };
  const sec = (k: AgacKisi) => {
    if (!sorgu) return;
    taslak.ekle(k, sorgu.bas);
    setSorgu(null);
  };
  const yolla = (e?: FormEvent) => {
    e?.preventDefault();
    if (!taslak.metin.trim() || kapali) return;
    gonder(taslak.metin, taslak.bahsedilen);
    taslak.sifirla();
    setSorgu(null);
  };
  const tus = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (acik) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setSecili((vurgulu + (e.key === "ArrowDown" ? 1 : -1) + oneriler.length) % oneriler.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        sec(oneriler[vurgulu]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setSorgu(null);
        return;
      }
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      yolla();
    }
  };

  const yazi = buyuk ? "py-2 text-[16px] leading-7" : "py-1 text-[14px] leading-6";
  return (
    <form onSubmit={yolla} className="relative">
      {acik && (
        <ul id={listeId} role="listbox" aria-label="Kişi önerileri" className="absolute inset-x-0 bottom-full z-40 mb-2 overflow-hidden rounded-xl border border-cizgi bg-panel p-1 shadow-buyuk">
          {oneriler.map((k, i) => (
            <li
              key={k.id}
              id={`${listeId}-${i}`}
              role="option"
              aria-selected={i === vurgulu}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => sec(k)}
              className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2.5 py-1.5 ${i === vurgulu ? "bg-vurgu-acik" : "hover:bg-hover"}`}
            >
              <Avatar kisi={k} boyut={30} />
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[14px] font-semibold">{k.ad}</span>
                <span className="block truncate text-[12.5px] text-soluk">{k.unvan}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <div
        className={`flex items-end gap-2 border border-cizgi bg-panel transition-[border-color,box-shadow] focus-within:border-[color-mix(in_srgb,var(--vurgu)_55%,var(--cizgi))] focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--vurgu)_14%,transparent)] ${
          buyuk ? "rounded-[18px] p-1.5 shadow-buyuk" : "rounded-xl px-3 py-2 shadow-yumusak"
        }`}
      >
        {sol}
        <div className="relative min-w-0 flex-1">
          {/* Ayna: textarea ile aynı dizgi; yalnız etiketlerin zeminini çizer. */}
          <div ref={ayna} aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden break-words whitespace-pre-wrap text-transparent ${yazi}`}>
            {parcala(taslak.metin, taslak.bahsedilen).map((p, i) =>
              p.tur === "kisi" ? (
                <span key={i} className="etiket-zemin">
                  {p.metin}
                </span>
              ) : (
                <span key={i}>{p.metin}</span>
              ),
            )}
          </div>
          <label htmlFor="mesaj" className="sr-only">
            Mesaj. Bir kişiden bahsetmek için @ yaz.
          </label>
          <textarea
            id="mesaj"
            ref={girdi}
            rows={1}
            value={taslak.metin}
            onChange={(e) => {
              taslak.degis(e.target.value, e.target.selectionStart);
              sorguyuOku(e.target);
            }}
            onSelect={(e) => sorguyuOku(e.currentTarget)}
            onBlur={() => setSorgu(null)}
            onScroll={(e) => ayna.current && (ayna.current.scrollTop = e.currentTarget.scrollTop)}
            onKeyDown={tus}
            placeholder={yerTutucu}
            disabled={kapali}
            autoComplete="off"
            enterKeyHint="send"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={acik}
            aria-controls={acik ? listeId : undefined}
            aria-activedescendant={acik ? `${listeId}-${vurgulu}` : undefined}
            className={`relative block max-h-[132px] w-full resize-none bg-transparent outline-none placeholder:text-soluk disabled:opacity-60 ${yazi}`}
          />
        </div>
        <button type="submit" disabled={kapali || !taslak.metin.trim()} aria-label="Gönder" className={`btn btn-birincil btn-ikon shrink-0 ${buyuk ? "h-11 w-11 rounded-[13px]" : "h-8 w-8 rounded-lg"}`}>
          <ArrowUp size={buyuk ? 20 : 16} strokeWidth={2.5} />
        </button>
      </div>
    </form>
  );
}
