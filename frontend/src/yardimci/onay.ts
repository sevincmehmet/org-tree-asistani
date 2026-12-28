// Onay isteğini insan diline çevirir: ne olacak, kimi etkiler. Hem sohbet kartı hem dar ekran kutucuğu kullanır.
import type { Islem, JsonNesne, Talep } from "../api/tipler";
import { hedefIslem } from "./islem";
import type { KisiHaritasi } from "./org";
import { turAdi } from "./talep";

export interface Aciklama {
  baslik: string;
  kisa: string;
  ne: string;
  etkilenen: { id: string; rol: string }[];
  birincil: string;
  tehlikeli?: boolean;
}

export function aciklamaUret(ad: string, args: JsonNesne, harita: KisiHaritasi, aktif: string, talepler: Map<number, Talep>, islemler: Islem[]): Aciklama {
  const k = (id: unknown) => (typeof id === "string" ? harita.get(id) : undefined);
  switch (ad) {
    case "calisani_tasi": {
      const c = k(args.calisan_id);
      const y = k(args.yeni_yonetici_id);
      const eski = c?.yonetici ? harita.get(c.yonetici) : undefined;
      return {
        baslik: "Çalışan taşınsın mı?",
        kisa: "Taşıma",
        ne: `${c?.ad ?? "Çalışan"}, ${y?.ad ?? "yeni yönetici"} ekibine taşınacak. Sadece bu oturumun ağacı değişir; gerçek veri değişmez.`,
        etkilenen: [
          ...(c ? [{ id: c.id, rol: "taşınacak" }] : []),
          ...(eski ? [{ id: eski.id, rol: "eski yönetici" }] : []),
          ...(y ? [{ id: y.id, rol: "yeni yönetici" }] : []),
        ],
        birincil: "Taşı",
      };
    }
    case "talebi_gonder": {
      const ben = harita.get(aktif);
      const yon = ben?.yonetici ? harita.get(ben.yonetici) : undefined;
      return {
        baslik: "Talep gönderilsin mi?",
        kisa: "Talep gönderimi",
        ne: yon
          ? `Taslağın, org tree'deki doğrudan yöneticin ${yon.ad}'in onayına gidecek. Onaylanınca İK bilgilendirilir.`
          : "Taslağın gönderilecek; üst yöneticin olmadığı için otomatik onaylanır.",
        etkilenen: [...(ben ? [{ id: ben.id, rol: "gönderen" }] : []), ...(yon ? [{ id: yon.id, rol: "onaylayacak" }] : [])],
        birincil: "Gönder",
      };
    }
    case "talebi_karara_bagla": {
      const no = Number(args.talep_no);
      const t = talepler.get(no);
      const red = args.karar === "red";
      return {
        baslik: red ? `#${no} reddedilsin mi?` : `#${no} onaylansın mı?`,
        kisa: red ? `#${no} için red kararı` : `#${no} için onay kararı`,
        ne: red
          ? `${t ? `${t.sahip.ad} adlı çalışanın ${turAdi(t.tur).toLocaleLowerCase("tr")} talebi` : "Talep"} reddedilecek; talep sahibine gerekçeyle bildirim gider.`
          : `${t ? `${t.sahip.ad} adlı çalışanın ${turAdi(t.tur).toLocaleLowerCase("tr")} talebi` : "Talep"} onaylanacak; İK'ya ve talep sahibine bildirim gider.`,
        etkilenen: [...(t ? [{ id: t.sahip.id, rol: "talep sahibi" }] : []), ...(!red ? [{ id: "e12", rol: "bilgilendirilecek" }] : [])],
        birincil: red ? "Reddet" : "Onayla",
        tehlikeli: red,
      };
    }
    case "islemi_geri_al": {
      const no = Number(args.islem_no ?? 0) || 0;
      const i = hedefIslem(islemler, no);
      const etiket = no ? `#${no}` : i ? `#${i.no}` : "Son taşıma";
      return {
        baslik: `${etiket} geri alınsın mı?`,
        kisa: `${etiket} geri alma`,
        ne: i
          ? `${i.kisi.ad}, ${i.yeni_yonetici.ad} ekibinden tekrar ${i.eski_yonetici.ad} ekibine dönecek. Ters taşımayı model değil kod kurar (işlem kaydından).`
          : `${no ? `#${no} numaralı işlem` : "Geri alınmamış en son taşıma"} kod tarafından işlem kaydından bulunup tersine çevrilecek.`,
        etkilenen: i
          ? [
              { id: i.kisi.id, rol: "geri dönecek" },
              { id: i.yeni_yonetici.id, rol: "şimdiki yönetici" },
              { id: i.eski_yonetici.id, rol: "önceki yönetici" },
            ]
          : [],
        birincil: "Geri al",
      };
    }
    default:
      return { baslik: "Bu işlem onay gerektiriyor", kisa: ad, ne: `Ajan ${ad} aracını çalıştırmak istiyor.`, etkilenen: [], birincil: "Onayla" };
  }
}
