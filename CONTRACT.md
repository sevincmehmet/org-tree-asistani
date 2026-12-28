# Backend ↔ arayüz sözleşmesi

Arayüz ağacı ve kartları araç cevaplarından ve session state'ten çizer. Buradaki adlar iki tarafta aynı kalmalı; tiplerin tamamı `frontend/src/api/tipler.ts` içinde.

## Ortak kurallar

- `kisi` = `{id, ad, unvan, departman}`
- Her araç cevabında `status` vardır: `ok`, `error`, `reddedildi`, `bulunamadi`.
- `reddedildi` cevabı `{mesaj, hedef_id}` taşır. `hedef_id` ağaçta kırmızı titreyecek kişidir, yoksa `null`.
- Kapsam = kullanıcı ve bütün alt ağacı. Görünür = kapsam ve kullanıcının kendi yöneticileri. Kural `org_asistani/guards.py` içinde, araç çalışmadan önce uygulanır.
- Mesajda seçilmiş kişi modele `Ad Soyad (e07)` biçiminde gider.

## Session state

| Anahtar | İçerik | Yazan |
|---|---|---|
| `aktif_kullanici_id` | Kimin gözünden bakıldığı | Arayüz; boşsa backend varsayılanı |
| `agac` | `[{id, ad, unvan, departman_id, departman, yonetici}]`, kökte `yonetici` null | Her turun başında ve taşımada backend |
| `tasimalar` | `{calisan_id: yeni_yonetici_id}`, yalnız bu oturum | Yönetici Asistanı |
| `islem_gecmisi` | `[islem]`, en yenisi sonda | Yönetici Asistanı |
| `geri_al_kartlari` | `{çağrı id: işlem no}`, açık geri alma kartının hedefi | Yönetici Asistanı |
| `taslak_talep` | `{tur, aciklama}` ya da null | Çalışan Asistanı |
| `gonderilen_talepler` | Bu oturumda gönderilen talep numaraları | Çalışan Asistanı |
| `talep_ozeti` | `{gonderdiklerim, onayimi_bekleyenler, bildirimler, guncellendi}` | Her turun başında backend |

## Yönetici Asistanı araçları

Onaylı araçlar `require_confirmation=True` ile çalışır.

| Araç | Argümanlar | `ok` cevabı | Onaylı |
|---|---|---|---|
| `ben_kimim` | | `kullanici` | |
| `calisan_ara` | `sorgu` | `sonuclar: [kisi]`, yalnız görünür kişiler | |
| `altimda_bul` | `sorgu` | `hedef`, `yol_yukaridan_asagi: [kisi]` | |
| `raporlama_zinciri` | `calisan_id` | `calisan`, `zincir_alttan_uste: [kisi]` | |
| `ekibi_listele` | `yonetici_id`, `dolayli_dahil` | `yonetici`, `kisi_sayisi`, `ekip: [kisi]` | |
| `departman_agaci` | `departman_id` | `agac: {id, ad, toplam_calisan, kisi_idleri, alt_departmanlar}`; göremediği biri varsa sayı ve id yerine `kisiler_gizli: true` | |
| `ortak_yonetici` | `calisan_id_1`, `calisan_id_2` | `kisiler`, `ortak_yonetici` | |
| `onayimi_bekleyenler` | | `talepler: [talep]` | |
| `ekibimin_talepleri` | | `talepler: [talep]` | |
| `bildirimlerim` | | `bildirimler: [bildirim]`, okundu yapar | |
| `islem_gecmisi` | | `islemler: [islem]`, en yenisi önce | |
| `calisani_tasi` | `calisan_id`, `yeni_yonetici_id` | `calisan`, `eski_yonetici`, `yeni_yonetici` | evet |
| `islemi_geri_al` | `islem_no` (0 = son taşıma) | `islem`, `geri_alinan` | evet |
| `talebi_karara_bagla` | `talep_no`, `karar` (`onay` / `red`), `not_` | `talep` | evet |

## Çalışan Asistanı araçları

| Araç | Argümanlar | `ok` cevabı | Onaylı |
|---|---|---|---|
| `ben_kimim` | | `kullanici`, `yoneticim` | |
| `talep_taslagi_olustur` | `tur` (`izin`, `teknik_destek`, `ekip_destegi`, `ik`), `aciklama` | `taslak` | |
| `taslagi_goster` | | `taslak` | |
| `talebi_gonder` | | `talep_no`, `onaylayan`, `durum` | evet |
| `taleplerim` | | `talepler: [talep]`, yönlendirme bilgisi çıkarılmış | |
| `bildirimlerim` | | `bildirimler: [bildirim]`, okundu yapar | |

## Talep akışı

1. Çalışan taslağı gönderir. Onaylayan, doğrudan yöneticisidir. Genel Müdür'ün üstü olmadığı için talebi otomatik onaylanır.
2. İzin dışı türlerde triyaj ajanı işi kimin üstleneceğini önerir (`yonlendirme`). Öneriyi onaylayan ve o kişiyi zaten görebilen yönetici görür, talep sahibi görmez.
3. Onaylayan karar verir. Onayda İK Müdürü (e12), varsa yönlendirilen kişi ve talep sahibi; redde yalnız talep sahibi bildirim alır.

`durum`: `onay_bekliyor`, `onaylandi`, `reddedildi`. `gecmis[].olay`: `gonderildi`, `triyaj`, `onaylandi`, `reddedildi`, `ik_bilgilendirildi`, `yonlendirildi`.

## Onay kartı

1. Backend, asıl araç için `{"error": "This tool call requires confirmation..."}` cevabını ve `adk_request_confirmation` çağrısını gönderir. Asıl çağrı `args.originalFunctionCall` içindedir.
2. Arayüz kartı gösterir, kararı yeni bir `/run_sse` isteğiyle yollar:

```json
{"functionResponse": {"id": "<onay çağrısının id'si>", "name": "adk_request_confirmation", "response": {"confirmed": true}}}
```

`id`, asıl aracın değil onay çağrısının id'sidir.
