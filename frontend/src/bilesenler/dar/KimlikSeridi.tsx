// Dar ekranın üst şeridi: kimin gözünden bakıldığı her an belli. Dokununca hesap değişir.
import { AnimatePresence, motion } from "framer-motion";
import { ChevronsUpDown, Menu } from "lucide-react";
import { useState } from "react";
import type { AgacKisi } from "../../api/tipler";
import { Avatar } from "../Avatar";
import { Cekmece } from "./Cekmece";

interface Props {
  ben: AgacKisi;
  kisiler: AgacKisi[];
  degistir: (id: string) => void;
  kapali: boolean;
  menuAc: () => void;
  rozet: number;
  /** Kaçıncı hesap değişimi (0 = açılış, dalga yok). */
  gecis: number;
}

export function KimlikSeridi({ ben, kisiler, degistir, kapali, menuAc, rozet, gecis }: Props) {
  const [secici, setSecici] = useState(false);
  return (
    <header className="absolute inset-x-0 top-0 z-30 border-b border-cizgi bg-panel pt-[env(safe-area-inset-top)] shadow-yumusak">
      <div className="relative flex h-[68px] items-center gap-1 overflow-hidden pr-2 pl-2">
        {/* Hesap değişince şeridin üstünden bir kez geçen sıcak dalga */}
        {gecis > 0 && <motion.span
          key={`dalga-${gecis}`}
          aria-hidden
          className="pointer-events-none absolute inset-0 origin-left bg-vurgu-acik"
          initial={{ scaleX: 0, opacity: 1 }}
          animate={{ scaleX: 1, opacity: [1, 1, 0] }}
          transition={{ scaleX: { duration: 0.5, ease: [0.22, 1, 0.36, 1] }, opacity: { duration: 1.9, times: [0, 0.6, 1] } }}
        />}
        <button
          type="button"
          onClick={() => setSecici(true)}
          disabled={kapali}
          aria-haspopup="dialog"
          aria-label={`${ben.ad}, ${ben.unvan} olarak bakıyorsun. Hesabı değiştir`}
          className="relative flex h-14 min-w-0 flex-1 items-center gap-3 rounded-2xl px-2 text-left hover:bg-hover disabled:hover:bg-transparent"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={ben.id}
              initial={{ y: 26, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -26, opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 28 }}
              className="flex min-w-0 items-center gap-3"
            >
              <Avatar kisi={ben} boyut={44} />
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[17px] tracking-tight">
                  <strong className="font-semibold">{ben.ad}</strong>
                  <span className="text-soluk"> olarak bakıyorsun</span>
                </span>
                <span className="mt-0.5 block truncate text-[14px] text-metin-2">{ben.unvan}</span>
              </span>
            </motion.span>
          </AnimatePresence>
          <ChevronsUpDown size={18} className="ml-auto shrink-0 text-soluk" aria-hidden />
        </button>
        <button type="button" onClick={menuAc} aria-haspopup="dialog" aria-label={rozet ? `Menü, ${rozet} yeni` : "Menü"} className="btn btn-hayalet btn-ikon relative h-11 w-11 shrink-0">
          <Menu size={20} />
          {rozet > 0 && <span className="absolute top-2 right-2 h-2.5 w-2.5 rounded-full border-2 border-panel bg-vurgu" aria-hidden />}
        </button>
      </div>
      <p className="sr-only" role="status">{`${ben.ad}, ${ben.unvan} olarak bakıyorsun`}</p>

      {secici && (
        <Cekmece baslik="Kim olarak bakmak istersin?" kapat={() => setSecici(false)} yer="ust">
          <ul className="space-y-0.5">
            {kisiler.map((k) => (
              <li key={k.id}>
                <button
                  type="button"
                  aria-current={k.id === ben.id ? "true" : undefined}
                  data-hesap={k.ad}
                  onClick={() => {
                    setSecici(false);
                    if (k.id !== ben.id) degistir(k.id);
                  }}
                  className={`flex min-h-[52px] w-full items-center gap-3 rounded-xl px-2.5 py-1.5 text-left ${k.id === ben.id ? "bg-vurgu-acik" : "hover:bg-hover"}`}
                >
                  <Avatar kisi={k} boyut={36} />
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-[15px] font-semibold">{k.ad}</span>
                    <span className="block truncate text-[13px] text-soluk">{k.unvan}</span>
                  </span>
                  {k.id === ben.id && <span className="cip h-6 bg-vurgu text-[12px] text-vurgu-metin">Sen</span>}
                </button>
              </li>
            ))}
          </ul>
        </Cekmece>
      )}
    </header>
  );
}
