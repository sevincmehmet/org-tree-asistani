// Yazılmakta olan mesaj: metin + içindeki "@Ad" etiketleri. Ağaçtaki karta dokunmak da aynı taslağa yazar.
import { useCallback, useMemo, useRef, useState } from "react";
import type { Bahsedilen } from "../yardimci/bahset";

interface Durum {
  metin: string;
  bahsedilen: Bahsedilen[];
  /** Etiketten sonra otomatik eklenen boşluğun yeri; hemen ek ya da noktalama gelirse boşluk geri alınır ("@Tolga Er'in"). */
  otoBosluk: number | null;
}

const BOS: Durum = { metin: "", bahsedilen: [], otoBosluk: null };

export function useTaslak() {
  const [d, setD] = useState<Durum>(BOS);
  const imlec = useRef(0);
  /** Metin programla değişince imlecin gideceği yer (YazmaAlani uygular). */
  const hedefImlec = useRef<number | null>(null);

  const degis = useCallback((metin: string, konum: number) => {
    imlec.current = konum;
    setD((o) => {
      const p = o.otoBosluk;
      if (p !== null && metin.length === o.metin.length + 1 && konum === p + 2 && /['’.,;:?!)]/.test(metin[p + 1])) {
        hedefImlec.current = p + 1;
        imlec.current = p + 1;
        return { ...o, metin: metin.slice(0, p) + metin.slice(p + 1), otoBosluk: null };
      }
      return { ...o, metin, otoBosluk: null };
    });
  }, []);

  /** Kişiyi imlecin olduğu yere (ya da `bas`tan imlece kadar yazılan "@sorgu"nun yerine) etiket olarak koyar. */
  const ekle = useCallback((kisi: Bahsedilen, bas?: number) => {
    setD((o) => {
      const son = Math.min(imlec.current, o.metin.length);
      const once = o.metin.slice(0, bas ?? son);
      const sonra = o.metin.slice(son);
      const on = once && !/[\s(]$/.test(once) ? " " : "";
      const yer = once.length + on.length + kisi.ad.length + 1;
      const bosluk = /^\s/.test(sonra) ? "" : " ";
      hedefImlec.current = yer + 1;
      return {
        metin: `${once}${on}@${kisi.ad}${bosluk}${sonra}`,
        bahsedilen: o.bahsedilen.some((b) => b.id === kisi.id) ? o.bahsedilen : [...o.bahsedilen, { id: kisi.id, ad: kisi.ad }],
        otoBosluk: bosluk ? yer : null,
      };
    });
  }, []);

  const sifirla = useCallback(() => {
    imlec.current = 0;
    hedefImlec.current = null;
    setD(BOS);
  }, []);

  const imlecYaz = useCallback((n: number) => {
    imlec.current = n;
  }, []);
  /** Bekleyen imleç konumunu bir kez verir. */
  const hedefImleciAl = useCallback(() => {
    const h = hedefImlec.current;
    hedefImlec.current = null;
    if (h !== null) imlec.current = h;
    return h;
  }, []);

  return useMemo(
    () => ({ metin: d.metin, bahsedilen: d.bahsedilen, imlecYaz, hedefImleciAl, degis, ekle, sifirla }),
    [d, imlecYaz, hedefImleciAl, degis, ekle, sifirla],
  );
}

export type TaslakApi = ReturnType<typeof useTaslak>;
