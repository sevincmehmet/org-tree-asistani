import type { AgentAdi } from "../api/tipler";

/** Boş sohbette gösterilen öneriler. */
export const ORNEK_SORULAR: Record<AgentAdi, string[]> = {
  org_asistani: [
    "Onayımı bekleyen talepler",
    "Bildirimlerim",
    "Ekibimde kimler var? Alt ekipler dahil",
    "İrem'i bul",
    "Emre'nin raporlama zincirini göster",
  ],
  calisan_asistani: [
    "Gelecek cuma izin almak istiyorum",
    "Taleplerim ne durumda?",
    "Bildirimlerim",
    "Yöneticim kim?",
    "Projede backend desteğine ihtiyacım var",
  ],
};
