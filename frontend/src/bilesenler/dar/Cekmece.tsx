// Yerel <dialog> üstünde çekmece: Esc, odak ve arka planı kapatma tarayıcıdan gelir.
import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

interface Props {
  baslik: string;
  kapat: () => void;
  children: ReactNode;
  /** "ust": kimlik şeridinin altından iner. "alt": alttan çıkar. */
  yer?: "ust" | "alt";
  /** İçerik kendi iç boşluğunu ve kaydırmasını yönetir. */
  ham?: boolean;
}

/** Kendi başlığı ve kapat düğmesi olan içerik için çıplak pencere (kişi profili). */
export function TamPencere({ etiket, kapat, children }: { etiket: string; kapat: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-label={etiket} onClose={kapat} onClick={(e) => e.target === e.currentTarget && ref.current?.close()} className="tam-pencere">
      {children}
    </dialog>
  );
}

export function Cekmece({ baslik, kapat, children, yer = "alt", ham }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onClose={kapat}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      className={`cekmece ${yer === "ust" ? "cekmece-ust" : "cekmece-alt"}`}
    >
      <div className={`flex min-h-0 flex-col ${ham ? "h-[min(78dvh,640px)]" : "max-h-[78dvh]"}`}>
        <div className="flex shrink-0 items-center gap-2 py-1.5 pr-1.5 pl-5">
          <h2 id={id} className="text-[15px] font-semibold tracking-tight">
            {baslik}
          </h2>
          <button type="button" onClick={() => ref.current?.close()} aria-label="Kapat" className="btn btn-hayalet btn-ikon ml-auto h-11 w-11">
            <X size={18} />
          </button>
        </div>
        <div className={ham ? "relative min-h-0 flex-1" : "min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[max(12px,env(safe-area-inset-bottom))]"}>{children}</div>
      </div>
    </dialog>
  );
}
