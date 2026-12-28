// Saf fonksiyon: sohbetin son turu → dar ekran kutucuğunun ne göstereceği.
import type { SohbetOgesi } from "./sohbet";

type Oge<T extends SohbetOgesi["tur"]> = Extract<SohbetOgesi, { tur: T }>;

export interface SonTur {
  soru: Oge<"kullanici">;
  araclar: Oge<"arac">[];
  /** Bekleyen ya da karara bağlanmış son onay isteği. */
  onay: Oge<"onay"> | null;
  /** Kodun geri çevirdiği araç çağrısı (before_tool_callback). */
  red: Oge<"arac"> | null;
  /** Varsa onaydan SONRA gelen son cevap; onay yoksa turun son cevabı. */
  cevap: Oge<"asistan"> | null;
  hata: Oge<"hata"> | null;
}

export function sonTur(sohbet: SohbetOgesi[]): SonTur | null {
  const bas = sohbet.findLastIndex((o) => o.tur === "kullanici");
  if (bas < 0) return null;
  const tur = sohbet.slice(bas + 1);
  const son = <T extends SohbetOgesi["tur"]>(liste: SohbetOgesi[], t: T) => (liste.findLast((o) => o.tur === t) as Oge<T> | undefined) ?? null;
  const onayYeri = tur.findLastIndex((o) => o.tur === "onay");
  const araclar = tur.filter((o): o is Oge<"arac"> => o.tur === "arac");
  return {
    soru: sohbet[bas] as Oge<"kullanici">,
    araclar,
    onay: son(tur, "onay"),
    red: araclar.findLast((a) => a.durum === "reddedildi") ?? null,
    cevap: son(tur.slice(onayYeri + 1), "asistan"),
    hata: son(tur, "hata"),
  };
}
