import { parcala, type Bahsedilen } from "../yardimci/bahset";

/** Gönderilmiş mesaj: "@Ad" etiketleri belirgin, id yok. */
export function BahsetmeliMetin({ metin, bahsedilen, sinif = "font-semibold" }: { metin: string; bahsedilen?: Bahsedilen[]; sinif?: string }) {
  return parcala(metin, bahsedilen).map((p, i) =>
    p.tur === "kisi" ? (
      <span key={i} className={sinif}>
        {p.metin}
      </span>
    ) : (
      p.metin
    ),
  );
}
