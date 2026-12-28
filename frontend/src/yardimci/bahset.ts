// Kişiden bahsetme: ekranda "@Tolga Er", modele "Tolga Er (e14)". Saf fonksiyonlar.
import type { KisiHaritasi } from "./org";

export interface Bahsedilen {
  id: string;
  ad: string;
}

export type Parca = { tur: "metin"; metin: string } | { tur: "kisi"; metin: string; kisi: Bahsedilen };

const HARF = /[\p{L}\p{N}]/u;

/** Metni düz parçalara ve "@Ad Soyad" etiketlerine böler. Bozulmuş etiket (ör. "@Tolga E") düz metindir. */
export function parcala(metin: string, bahsedilen: Bahsedilen[] = []): Parca[] {
  const sonuc: Parca[] = [];
  const kalan = [...bahsedilen];
  let duz = "";
  let i = 0;
  while (i < metin.length) {
    if (metin[i] === "@") {
      // Uzun ad önce: "@Can" ile "@Can Öztürk" karışmasın.
      const adaylar = kalan.filter((b) => metin.startsWith(b.ad, i + 1) && !HARF.test(metin[i + 1 + b.ad.length] ?? "")).sort((a, b) => b.ad.length - a.ad.length);
      const kisi = adaylar[0];
      if (kisi) {
        // Aynı addan iki kişi varsa eklenme sırasıyla eşleşsin; tek kişiyse tekrar tekrar kullanılabilsin.
        if (kalan.filter((b) => b.ad === kisi.ad).length > 1) kalan.splice(kalan.indexOf(kisi), 1);
        if (duz) sonuc.push({ tur: "metin", metin: duz });
        duz = "";
        sonuc.push({ tur: "kisi", metin: `@${kisi.ad}`, kisi });
        i += kisi.ad.length + 1;
        continue;
      }
    }
    duz += metin[i++];
  }
  if (duz) sonuc.push({ tur: "metin", metin: duz });
  return sonuc;
}

/** Modele giden metin: etiketler "Ad (id)" olur. */
export const modelMetni = (metin: string, bahsedilen: Bahsedilen[] = []): string =>
  parcala(metin, bahsedilen)
    .map((p) => (p.tur === "kisi" ? `${p.kisi.ad} (${p.kisi.id})` : p.metin))
    .join("");

/** "Ad (e14)" biçimindeki id'ler (sırayla). */
export const etiketliIdler = (metin: string): string[] => [...metin.matchAll(/\((e\d+)\)/g)].map((m) => m[1]);

/** İmleçten önce yazılmakta olan "@sorgu". Yoksa null. */
export function yazilanSorgu(metin: string, imlec: number): { bas: number; sorgu: string } | null {
  const once = metin.slice(0, imlec);
  const m = once.match(/(^|[\s(])@([\p{L}]*(?: [\p{L}]*)?)$/u);
  return m ? { bas: imlec - m[2].length - 1, sorgu: m[2] } : null;
}

/**
 * Gösterim kuralı: ajan cevabında kişi id'si geçerse yerine kişinin adı yazılır.
 * "Tolga Er (e14)" → "Tolga Er", tek başına "e14" → "Tolga Er". Başka hiçbir kelimeye dokunmaz;
 * ağaçta olmayan id'ler olduğu gibi kalır.
 */
export function idleriAdaCevir(metin: string, harita: KisiHaritasi, akiyor = false): string {
  // Akış sırasında yarım kalan "(e1" bir an görünmesin.
  let s = akiyor ? metin.replace(/\s*\((?:id:?\s*)?`?e?\d*`?$/i, "") : metin;
  for (const { id, ad } of harita.values()) {
    if (s.includes(id)) s = s.replaceAll(new RegExp(`(${ad}(?:\\*\\*)?)\\s*\\((?:id:?\\s*)?\`?${id}\`?\\)`, "giu"), "$1");
  }
  return s.replace(/(?<![\p{L}\p{N}_#])`?(e\d{2,})`?(?![\p{L}\p{N}_])/gu, (tam, id: string) => harita.get(id)?.ad ?? tam);
}
