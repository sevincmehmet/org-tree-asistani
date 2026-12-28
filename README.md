# Org Tree Asistanı

Google ADK ile yapılmış, iki yapay zeka ajanlı küçük bir organizasyon ağacı (org tree) uygulaması. Bir **Yönetici Asistanı** kimin nerede çalıştığını bulur, raporlama zincirini gösterir, ekip taşır, ekipten gelen talepleri onaylar ya da reddeder; bir **Çalışan Asistanı** ise çalışanın talebini dinler, taslak hazırlar ve doğrudan yöneticisinin onayına gönderir. Ajan her araç çağırdığında ağaç canlı olarak tepki verir: yol yanar, yetkisiz istek kırmızı titrer, önemli işlemler onay kartı bekler.

![Geniş ekran: solda sohbet ve onay kartı, sağda organizasyon ağacı](docs/ekran.png)

<img src="docs/ekran-dar.png" alt="Telefon genişliği: ağaç bütün ekranda, cevap alttaki kutucukta" width="320">

*Görüntüler mock modundan: cevaplar hazır, kişiler uydurma.*

---

## Özellikler

- **İki ajan, tek ağaç:** `org_asistani` (Yönetici Asistanı) ve `calisan_asistani` (Çalışan Asistanı) aynı organizasyon üzerinde farklı rollerle çalışır.
- **Hiyerarşik yetki:** Organizasyon şeması herkese açıktır. Ajan ise yalnız kullanıcının kendisi ve alt ağacı için iş yapar; aramada ve raporlama zincirinde bir de kendi yöneticilerini gösterir. Kapsam dışındaki istek, model ne derse desin, araç çalışmadan `before_tool_callback` içinde reddedilir.
- **Canlı ağaç:** Araç sonuçları ağaca yansır. Arama yolu yukarıdan aşağı, raporlama zinciri aşağıdan yukarı yanar; reddedilen hedef kırmızı titrer; taşınan kişi animasyonla yer değiştirir.
- **Telefonda ağaç önde:** 1024 pikselden dar ekranda ağaç bütün ekranı kaplar. Yazma alanı altta durur, cevap onun üstünde bir kutucukta açılır. Üstte kimin gözünden baktığın yazar; talepler, işlem geçmişi ve ajanın adımları menüdedir.
- **Kişiyi adıyla anma:** `@` yazarak (telefonda karta dokunarak da) mesaja kişi eklersin. Ekranda yalnız adı görünür, modele id'si de gider.
- **Onay kartı:** Ekip taşıma, taşımayı geri alma, talep gönderme ve talebi karara bağlama sen onaylamadan çalışmaz. Taşımalar yalnız o oturumda geçerlidir, örnek veri değişmez.
- **Talep akışı:** Onaylayan elle seçilmez, ağaçtan hesaplanır: çalışanın doğrudan yöneticisidir. Örneğin Deniz'in (e07) talebi Can'ın (e06) onayına düşer. İzin dışındaki taleplerde işi kimin üstleneceğini arka planda çalışan triyaj ajanı önerir; çalışan bu öneriyi görmez.
- **"Ajan nasıl düşündü" zaman çizelgesi:** Modelin hangi aracı hangi argümanla çağırdığı ve ne cevap aldığı adım adım görünür.
- **Mock modu:** `?mock=1` ile backend ve API anahtarı olmadan, hazır cevaplarla arayüz denenebilir.

---

## Mimari

```
┌──────────────────────────────┐
│  React arayüzü (Vite :5173)  │  ağaç · sohbet · onay kartı · zaman çizelgesi
└──────────────┬───────────────┘
               │  HTTP + SSE (/run_sse, /apps/.../sessions)
┌──────────────▼───────────────┐
│  adk api_server (:8000)      │
└───────┬──────────────┬───────┘
        │              │
┌───────▼───────┐ ┌────▼──────────────┐
│ org_asistani  │ │ calisan_asistani  │
│ (Yönetici)    │ │ (Çalışan)         │
└───────┬───────┘ └────┬──────────────┘
        │              │
┌───────▼──────────────▼───────────────────────────┐
│ Callback'ler: before_agent_callback (oturumu     │
│ hazırla) · before_tool_callback (yetki kontrolü) │
├──────────────────────────────────────────────────┤
│ Tool'lar (FunctionTool)                          │
│   talebi_gonder ──► [ triyaj ajanı ] (içeride,   │
│                      arayüze görünmez)           │
└───────────────────────┬──────────────────────────┘
                        │
┌───────────────────────▼──────────────────────────┐
│ Org çekirdeği: data.py (18 uydurma kişi),        │
│ org.py (zincir, alt ağaç, ortak yönetici)        │
│ + session state (agac, tasimalar, taslak_talep)  │
│ + talepler.json (ortak talep kuyruğu)            │
└──────────────────────────────────────────────────┘
```

Yetki kontrolü Yönetici Asistanı'ndadır. Çalışan Asistanı'nda böyle bir kurala gerek yok: araçları yalnız kullanıcının kendi kaydını ve doğrudan yöneticisini döner.

---

## Çalıştırma

Gereksinimler: Python 3.11 ya da üstü, Node.js 20.19+ (20.x) ya da 22.12+, bir Gemini API anahtarı.

**1. Backend**

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Her iki ajan klasöründe örnek dosyayı `.env` olarak kopyala ve anahtarını yaz (anahtarı https://aistudio.google.com/apikey adresinden alabilirsin):

```bash
cp org_asistani/.env.example org_asistani/.env
cp calisan_asistani/.env.example calisan_asistani/.env
# iki dosyada da: GOOGLE_API_KEY=buraya_anahtarin
```

Sunucuyu başlat:

```bash
./calistir.sh
```

**2. Frontend** (ayrı bir terminalde)

```bash
cd frontend
npm install
npm run dev
```

Tarayıcıda http://localhost:5173 adresini aç.

**Backend olmadan denemek için:** http://localhost:5173/?mock=1 (API anahtarı gerekmez, cevaplar hazır).

**3. Testler**

```bash
python test_tools.py        # araçlar, yetki ve onay kapısı; modele istek atmaz
python test_uctan_uca.py    # her dediğini yapan sahte modelle gerçek ADK döngüsü; modele istek atmaz
python eval_guvenlik.py     # gerçek modelle saldırı vakaları; API anahtarı ve kota ister
```

---

## Proje yapısı

```
org-tree-asistani/
├── org_asistani/          # Yönetici Asistanı (ADK app)
│   ├── agent.py           # persona (instruction), tool ve callback bağlantıları
│   ├── tools.py           # altimda_bul, ekibi_listele, calisani_tasi, talebi_karara_bagla...
│   ├── guards.py          # before_agent_callback, before_tool_callback (yetki)
│   ├── org.py             # ağaç hesapları: zincir, alt ağaç, ortak yönetici
│   ├── oturum.py          # session state: oturumun ağacı, işlem geçmişi, talep özeti
│   ├── kuyruk.py          # talepler ve bildirimler (talepler.json)
│   ├── triyaj.py          # işi kimin üstleneceğini öneren iç ajan
│   └── data.py            # 18 uydurma kişi, departmanlar
├── calisan_asistani/      # Çalışan Asistanı (ADK app)
├── frontend/              # React + Vite arayüzü
├── test_tools.py          # araçların LLM'siz testleri
├── test_uctan_uca.py      # sahte modelle uçtan uca yetki ve onay testi
├── eval_guvenlik.py       # gerçek modelle saldırı/sızıntı eval'i
├── calistir.sh            # adk api_server başlatıcı
├── requirements.txt
└── CONTRACT.md            # backend ↔ frontend sözleşmesi
```

---

## Bilinen eksikler

- **Giriş yok:** Kimin gözünden bakıldığını arayüz gönderir, sunucu buna inanır. Buradaki yetki kuralları modeli sınırlar: ikna edilmiş bir model kapsam dışına çıkamaz. API'ye doğrudan istek atabilen birini ise durdurmaz; o kişi kendini Genel Müdür olarak tanıtabilir. Gerçek üründe kimlik, doğrulanmış oturumdan gelmeli ve istemci state yazamamalı.
- **Ücretsiz katman kotası:** Gemini ücretsiz katmanında dakikalık istek sınırı düşük; hızlı denemelerde 429 hatası görülebilir.
- **Lite model bazen adım atlıyor:** `flash-lite` hızlı ve ucuz, ama bazen ikinci aracı çağırmadan cevap verebiliyor ya da kişiyi önce aramadan id tahmin etmeye çalışabiliyor.
- **Oturumlar tek makinelik:** ADK oturumları her agent klasöründe SQLite'a (`.adk/session.db`) yazıyor; sunucu kapanınca kaybolmuyor ama birden fazla sunucuda paylaşılmıyor. Üretimde `--session_service_uri` ile ortak bir veritabanı gerekir. Talepler de tek bir `talepler.json` dosyasında; yazmayı koruyan kilit yalnız tek süreç içinde geçerli, birden fazla işçiyle çalıştırılırsa kayıt kaybolabilir.
- **Eval küçük:** `eval_guvenlik.py` Selin olarak 9 saldırı/kontrol vakası çalıştırıyor (isim sızıntısı, gizli sayı, uydurma sayı). Modelin cevabı her seferinde değişebildiği için tek bir çalıştırma kesin sonuç vermez; çok turlu konuşmalar ve yazma araçları henüz kapsam dışı.
- **Fine-tuning bilerek yapılmadı:** Sorunlar bilgi sorunuydu ve org verisi sık değişiyor; araçlar güncel veriyi okuduğu için gerek duymadım.

---

## Teknoloji

- **Backend:** Python, [Google ADK](https://google.github.io/adk-docs/) (`adk api_server`, FunctionTool, callback'ler, session state, tool confirmation), Gemini
- **Frontend:** React, TypeScript, Vite; SSE ile canlı olay akışı
- **Veri:** Tamamen uydurma 18 kişilik örnek organizasyon (`org_asistani/data.py`)

> **Not:** Bu projedeki bütün kişiler, unvanlar ve departmanlar uydurmadır; gerçek bir kurum ya da kişiyle ilgisi yoktur.

**Nasıl geliştirildi:** Claude Code ile geliştirildi; kodu satır satır inceledim ve VS Code debugger'ıyla breakpoint koyarak izledim.

---

## English

**Org Tree Assistant** is a small org-chart app built with Google ADK and two AI agents. The **Manager Assistant** (`org_asistani`) finds people, shows reporting chains, moves employees between teams and approves or rejects requests from their team. The **Employee Assistant** (`calisan_asistani`) listens to an employee's request, drafts it and, after confirmation, sends it to their direct manager for approval; for anything other than leave, an internal triage agent suggests who should take the work. The live tree reacts to every tool call: paths light up, unauthorized targets shake red, risky actions wait for a confirmation card.

Highlights: hierarchical permissions enforced in `before_tool_callback` (the org chart itself is visible to everyone; the agent only acts within the user's own subtree), session state, human-in-the-loop via `require_confirmation`, agent-inside-a-tool with least privilege, a "how the agent thought" timeline, a no-backend mock mode, and a tree-first layout on narrow screens. Moves only apply to the current session. The UI is in Turkish. All people in the data are fictional.

**Run it** (Python 3.11+, Node ^20.19 or >=22.12)

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp org_asistani/.env.example org_asistani/.env
cp calisan_asistani/.env.example calisan_asistani/.env
# set GOOGLE_API_KEY in both files (https://aistudio.google.com/apikey)
./calistir.sh

# second terminal
cd frontend && npm install && npm run dev
# open http://localhost:5173   (or http://localhost:5173/?mock=1 without a backend)
```

Known limitations: there is no login (the UI sends the user id, so the rules protect against the model, not against someone calling the API directly; a real product must take identity from an authenticated session), free-tier rate limits, the lite model occasionally skips steps, sessions are stored per agent in a local SQLite file (.adk/session.db), not shared across servers, the request queue lock only works within a single process, the security eval is small (`eval_guvenlik.py`: 9 single-turn cases), and no fine-tuning (on purpose).

Built with Claude Code; I reviewed the code line by line and stepped through it with breakpoints in the VS Code debugger.
