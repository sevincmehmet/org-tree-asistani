// Dar/dikey ekran (< 1024px): ağaç bütün ekranı kaplar. Üstte kimlik, altta yazma alanı;
// cevap yazma alanının üstünde kutucuk olarak açılır. Ayrı sohbet paneli yok, eski mesajlar "geçmiş"te.
import { AnimatePresence } from "framer-motion";
import { BookOpen, Braces, Briefcase, GraduationCap, History, Inbox, MessagesSquare, Moon, Network, RotateCcw, Route, Sun, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { AgacKisi, Islem } from "../../api/tipler";
import { sonTur } from "../../durum/sonTur";
import type { AgacGorunumuApi } from "../../durum/useAgacGorunumu";
import type { AjanApi } from "../../durum/useAjan";
import type { TaslakApi } from "../../durum/useTaslak";
import { DERSLER, KAVRAMLAR } from "../../icerik/dersler";
import type { AgentAdi, Ders } from "../../icerik/tipler";
import { AGENT_BILGI } from "../../yardimci/agentBilgi";
import type { Bahsedilen } from "../../yardimci/bahset";
import { asagiYol, kapsamHesapla, zincir, type KisiHaritasi } from "../../yardimci/org";
import type { BirlesikOzet } from "../../yardimci/talep";
import type { Tema } from "../../yardimci/useTema";
import { efektKisileri } from "../../viz/olayEslestir";
import { GecmisListesi } from "../agac/GecmisListesi";
import { OrgSema } from "../agac/OrgSema";
import { ProfilPaneli } from "../agac/ProfilPaneli";
import { Avatar } from "../Avatar";
import { DerslerPaneli } from "../DerslerPaneli";
import { DusunceCizelgesi } from "../DusunceCizelgesi";
import { Mesajlar } from "../sohbet/Mesajlar";
import { StatePaneli } from "../StatePaneli";
import { TaleplerPaneli, type TalepBolumu } from "../talepler/TaleplerPaneli";
import { YazmaAlani } from "../YazmaAlani";
import { Cekmece, TamPencere } from "./Cekmece";
import { KimlikSeridi } from "./KimlikSeridi";
import { Kutucuk } from "./Kutucuk";

type Pencere = "menu" | "gecmis" | "talepler" | "islemler" | "dersler" | "dusunce" | "state" | "profil" | null;

const SERIT_Y = 68;
const EN_COK_HEDEF = 5;

interface Props {
  api: AjanApi;
  ogrenme: boolean;
  modDegistir: () => void;
  tema: Tema;
  temaDegistir: () => void;
  agac: AgacKisi[];
  harita: KisiHaritasi;
  aktif: string;
  g: AgacGorunumuApi;
  ozet: BirlesikOzet;
  ozetVar: boolean;
  islemler: Islem[];
  taslak: TaslakApi;
  /** "@" ile önerilecek kişiler. */
  kisiler: AgacKisi[];
  ilerleme: Record<number, number>;
  dene: (d: Ders) => void;
  sonraki: (d: Ders) => void;
}

function MenuSatiri({ Ikon, etiket, ek, onClick, kapali }: { Ikon: LucideIcon; etiket: string; ek?: string | number; onClick: () => void; kapali?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={kapali} className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] hover:bg-hover disabled:opacity-50">
      <Ikon size={18} className="text-soluk" aria-hidden /> {etiket}
      {ek ? <span className="ml-auto rounded-full bg-notr-acik px-2 py-0.5 text-[13px] font-semibold tabular-nums">{ek}</span> : null}
    </button>
  );
}

export function DarDuzen({ api, ogrenme, modDegistir, tema, temaDegistir, agac, harita, aktif, g, ozet, ozetVar, islemler, taslak, kisiler, ilerleme, dene, sonraki }: Props) {
  const [pencere, setPencere] = useState<Pencere>(null);
  const [kapali, setKapali] = useState<string | null>(null); // kapatılan kutucuğun sorusu
  const [gecis, setGecis] = useState(0);
  const [elle, setElle] = useState<{ idler: string[]; no: number }>({ idler: [], no: 0 }); // profilden istenen kadraj
  const [bolum, setBolum] = useState<TalepBolumu>("bekleyenler");
  const kapsam = useMemo(() => kapsamHesapla(agac, aktif), [agac, aktif]);
  const ben = harita.get(aktif) ?? agac[0];
  const hazir = api.baglanti !== "kontrol";
  const yoneticiMi = api.aktifAgent === "org_asistani";

  const tur = useMemo(() => sonTur(api.aktif.sohbet), [api.aktif.sohbet]);
  const bekleyenOnay = tur?.onay && tur.onay.karar === null ? tur.onay : null;
  const kutucuk = tur && (tur.soru.anahtar !== kapali || bekleyenOnay) ? tur : null;
  const secili = g.secili && g.secili !== aktif ? harita.get(g.secili) : undefined;

  // Alt bölümün (kutucuk + yazma alanı) yüksekliği: ağaç kalan boşluğa göre kadrajlanır.
  const altRef = useRef<HTMLDivElement>(null);
  const [alt, setAlt] = useState(96);
  useLayoutEffect(() => {
    const el = altRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setAlt(Math.round(el.offsetHeight)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Konuşulan kişiler: onay bekleniyorsa ondan etkilenenler, yoksa son ajan efektinin kişileri.
  const hedefler = useMemo(() => {
    if (bekleyenOnay?.orijinal.name === "calisani_tasi") {
      const c = harita.get(String(bekleyenOnay.orijinal.args?.calisan_id));
      return [c?.id, c?.yonetici, String(bekleyenOnay.orijinal.args?.yeni_yonetici_id)].filter((x): x is string => !!x && harita.has(x));
    }
    if (!kutucuk) return elle.idler;
    if (!api.efekt) return [];
    const red = api.efekt.liste.find((e) => e.tur === "red");
    const idler = efektKisileri(api.efekt.liste);
    // Red'de iki uç birlikte görünsün: ben ve ulaşamadığım kişi.
    return red ? [...new Set([...idler, aktif])] : idler.slice(0, EN_COK_HEDEF);
  }, [bekleyenOnay, kutucuk, elle, api.efekt, harita, aktif]);

  // Taşıma onayı beklerken iki uç ağaçta açık ve belirgin olsun (kapalı dallar da açılır).
  const { yerelEfekt } = api;
  const onayId = bekleyenOnay?.anahtar;
  useEffect(() => {
    if (!onayId || bekleyenOnay?.orijinal.name !== "calisani_tasi") return;
    const { calisan_id, yeni_yonetici_id } = bekleyenOnay.orijinal.args ?? {};
    yerelEfekt([
      { tur: "nabiz", idler: [String(calisan_id)] },
      { tur: "vurgu", idler: [String(yeni_yonetici_id)] },
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnız yeni onay isteğinde
  }, [onayId]);

  const redHedefi = kutucuk?.red && !bekleyenOnay && typeof kutucuk.red.cevap?.hedef_id === "string" ? kutucuk.red.cevap.hedef_id : null;
  const bag = redHedefi ? { id: redHedefi, renk: "var(--tehlike)" } : null;

  const bekleyenler = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of ozet.hepsi.values()) if (t.durum === "onay_bekliyor") m.set(t.onaylayan.id, (m.get(t.onaylayan.id) ?? 0) + 1);
    return m;
  }, [ozet]);
  const bekleyenSayi = ozet.onayimi_bekleyenler.filter((t) => t.durum === "onay_bekliyor").length;
  const okunmamis = ozet.bildirimler.filter((b) => !b.okundu).length;

  // Kutucuk açılınca seçim şeridi anlamını yitirir.
  const { sec } = g;
  const soruAnahtari = tur?.soru.anahtar;
  useEffect(() => {
    sec(null);
    setElle((o) => (o.idler.length ? { idler: [], no: o.no + 1 } : o));
  }, [soruAnahtari, aktif, sec]);

  const tikla = useCallback(
    (id: string) => {
      const k = harita.get(id);
      if (!k) return;
      sec(id, false);
      // Karta dokunmak kişiyi yazılan mesaja ekler.
      if (!api.calisiyor && !bekleyenOnay && id !== aktif) taslak.ekle(k);
    },
    [harita, sec, api.calisiyor, bekleyenOnay, aktif, taslak],
  );

  const gonder = (metin: string, bahsedilen: Bahsedilen[]) => void api.gonder(metin, undefined, bahsedilen);
  const hesapDegistir = (id: string) => {
    setKapali(tur?.soru.anahtar ?? null);
    taslak.sifirla();
    setGecis((n) => n + 1);
    g.varsayilanaDon();
    void api.kullaniciDegistir(id);
  };
  const kapat = () => setPencere(null);
  const sor = (m: string) => {
    kapat();
    void api.gonder(m);
  };
  // Profilden kendi kartıma da geçilebilir; o yüzden "secili" değil g.secili.
  const seciliProfil = pencere === "profil" && g.secili ? harita.get(g.secili) : undefined;
  const kadrajla = (idler: string[]) => setElle((o) => ({ idler, no: o.no + 1 }));
  const yolGoster = (id: string) => {
    kapat();
    const asagi = kapsam.kapsam.has(id);
    const z = zincir(harita, aktif);
    const yol = asagi ? asagiYol(harita, aktif, id) : z.slice(0, z.indexOf(id) + 1);
    if (!yol || yol.length < 2) return;
    api.yerelEfekt([{ tur: "yol", idler: yol, yon: asagi ? "asagi" : "yukari" }]);
    kadrajla(yol);
  };

  return (
    <main className="relative min-h-0 flex-1 overflow-hidden bg-panel-2">
      <h1 className="sr-only">Org Asistanı</h1>
      <div className="absolute inset-0">
        <OrgSema
          agac={agac}
          aktif={aktif}
          kapsam={kapsam}
          efekt={api.efekt}
          g={g}
          bekleyenler={bekleyenler}
          tikla={tikla}
          sagBosluk={0}
          dar={{ ust: SERIT_Y, alt, hedefler, tazele: elle.no, bag, dugmeler: !kutucuk && !secili }}
        />
      </div>

      <KimlikSeridi ben={ben} kisiler={agac} degistir={hesapDegistir} kapali={api.calisiyor || !!bekleyenOnay} menuAc={() => setPencere("menu")} rozet={bekleyenSayi + okunmamis} gecis={gecis} />

      <div ref={altRef} className="absolute inset-x-0 bottom-0 z-20 mx-auto flex max-w-[640px] flex-col gap-2 px-3 pt-2 pb-[max(12px,env(safe-area-inset-bottom))]">
        <AnimatePresence mode="popLayout">
          {kutucuk && (
            <Kutucuk
              key={kutucuk.soru.anahtar}
              tur={kutucuk}
              calisiyor={api.calisiyor}
              harita={harita}
              kapsam={kapsam}
              aktif={aktif}
              talepler={ozet.hepsi}
              islemler={islemler}
              onayla={(id, k) => void api.onayla(id, k)}
              kapat={() => setKapali(kutucuk.soru.anahtar)}
            />
          )}
        </AnimatePresence>
        {!kutucuk && secili && (
          <div className="flex min-h-[52px] items-center gap-3 rounded-[18px] border border-cizgi bg-panel py-1 pr-1 pl-3 shadow-buyuk">
            <Avatar kisi={secili} boyut={32} />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[15px] font-semibold">{secili.ad}</span>
              <span className="block truncate text-[13.5px] text-metin-2">{secili.unvan}</span>
            </span>
            <button type="button" onClick={() => setPencere("profil")} className="btn btn-hayalet h-11 px-4 text-[14px]">
              Profil
            </button>
          </div>
        )}
        <YazmaAlani
          buyuk
          taslak={taslak}
          kisiler={kisiler}
          gonder={gonder}
          kapali={api.calisiyor || !hazir || !!bekleyenOnay}
          yerTutucu={bekleyenOnay ? "Önce yukarıdaki kararı ver" : !hazir ? "Bağlanıyor…" : "Bir şey sor, kişi için karta dokun"}
          sol={
            <button type="button" onClick={() => setPencere("gecmis")} aria-haspopup="dialog" aria-label="Önceki mesajlar" title="Önceki mesajlar" className="btn btn-hayalet btn-ikon h-11 w-11 shrink-0 rounded-[13px]">
              <MessagesSquare size={19} />
            </button>
          }
        />
      </div>

      {pencere === "menu" && (
        <Cekmece key="menu" baslik="Menü" kapat={kapat}>
          <div role="radiogroup" aria-label="Asistan seçimi" className="mb-2 grid grid-cols-2 gap-1 rounded-2xl bg-notr-acik p-1">
            {(Object.keys(AGENT_BILGI) as AgentAdi[]).map((a) => (
              <button
                key={a}
                type="button"
                role="radio"
                aria-checked={a === api.aktifAgent}
                disabled={api.calisiyor}
                onClick={() => {
                  api.agentSec(a);
                  kapat();
                }}
                className={`min-h-11 rounded-xl text-[14px] font-semibold ${a === api.aktifAgent ? "bg-panel shadow-yumusak" : "text-soluk"}`}
              >
                {AGENT_BILGI[a].ad}
              </button>
            ))}
          </div>
          <MenuSatiri Ikon={Inbox} etiket="Talepler ve bildirimler" ek={bekleyenSayi + okunmamis} onClick={() => setPencere("talepler")} />
          {yoneticiMi && <MenuSatiri Ikon={History} etiket="İşlem geçmişi" ek={islemler.length} onClick={() => setPencere("islemler")} />}
          {ogrenme && <MenuSatiri Ikon={BookOpen} etiket="Dersler" onClick={() => setPencere("dersler")} />}
          {ogrenme && <MenuSatiri Ikon={Route} etiket="Ajan nasıl düşündü?" onClick={() => setPencere("dusunce")} />}
          {ogrenme && <MenuSatiri Ikon={Braces} etiket="State (geliştirici)" onClick={() => setPencere("state")} />}
          <div className="my-1.5 h-px bg-cizgi" />
          <MenuSatiri Ikon={ogrenme ? Briefcase : GraduationCap} etiket={ogrenme ? "Uygulama moduna geç" : "Öğrenme moduna geç"} onClick={modDegistir} />
          <MenuSatiri Ikon={tema === "dark" ? Sun : Moon} etiket={tema === "dark" ? "Açık tema" : "Koyu tema"} onClick={temaDegistir} />
          <MenuSatiri
            Ikon={RotateCcw}
            etiket="Yeni oturum"
            kapali={api.calisiyor}
            onClick={() => {
              kapat();
              void api.yeniOturum();
            }}
          />
          <p className="flex items-center gap-2 px-3 py-2 text-[13px] text-soluk">
            <Network size={14} aria-hidden />
            {api.baglanti === "bagli" ? "ADK sunucusuna bağlı" : api.baglanti === "mock" ? "Mock mod: cevaplar tarayıcıda hazır senaryodan geliyor" : "Bağlanıyor…"}
          </p>
        </Cekmece>
      )}

      {pencere === "gecmis" && (
        <Cekmece key="gecmis" baslik="Önceki mesajlar" kapat={kapat}>
          {api.aktif.sohbet.length ? (
            <div className="px-1 py-2">
              <Mesajlar agent={api.aktifAgent} sohbet={api.aktif.sohbet} calisiyor={api.calisiyor} harita={harita} aktif={aktif} talepler={ozet.hepsi} islemler={islemler} onayla={(id, k) => void api.onayla(id, k)} />
            </div>
          ) : (
            <p className="px-2 py-6 text-center text-[15px] text-soluk">Henüz mesaj yok.</p>
          )}
        </Cekmece>
      )}

      {pencere === "talepler" && (
        <Cekmece key="talepler" baslik="Talepler" kapat={kapat} ham>
          <TaleplerPaneli
            ozet={ozet}
            ozetVar={ozetVar}
            kullaniciAdi={ben.ad}
            calisiyor={api.calisiyor}
            hazir={hazir}
            bolum={bolum}
            setBolum={setBolum}
            vurguluTalep={null}
            okunmamis={okunmamis}
            karar={(no, k) => {
              kapat();
              void api.talepKarari(no, k);
            }}
            sor={sor}
            talepAc={(no) => setBolum(ozet.onayimi_bekleyenler.some((t) => t.no === no) ? "bekleyenler" : "gonderdiklerim")}
          />
        </Cekmece>
      )}

      {pencere === "islemler" && (
        <Cekmece key="islemler" baslik="İşlem geçmişi" kapat={kapat}>
          <GecmisListesi islemler={islemler} geriAl={(no) => sor(`#${no} numaralı işlemi geri al`)} pasif={api.calisiyor} />
        </Cekmece>
      )}

      {pencere === "dersler" && (
        <Cekmece key="dersler" baslik="Dersler" kapat={kapat} ham>
          <div className="flex h-full min-h-0 flex-col">
            <DerslerPaneli
              dersler={DERSLER}
              kavramlar={KAVRAMLAR}
              ilerleme={ilerleme}
              kisiAdi={(id) => harita.get(id)?.ad ?? id}
              calisiyor={api.calisiyor || !hazir}
              dene={(d) => {
                kapat();
                dene(d);
              }}
              sonraki={(d) => {
                kapat();
                sonraki(d);
              }}
            />
          </div>
        </Cekmece>
      )}

      {pencere === "dusunce" && (
        <Cekmece key="dusunce" baslik="Ajan nasıl düşündü?" kapat={kapat}>
          <DusunceCizelgesi olaylar={api.aktif.turOlaylari} calisiyor={api.calisiyor} />
        </Cekmece>
      )}

      {pencere === "state" && (
        <Cekmece key="state" baslik="State" kapat={kapat} ham>
          <StatePaneli state={api.aktif.state} sonDelta={api.aktif.sonDelta} sid={api.aktif.sid} />
        </Cekmece>
      )}

      {seciliProfil && (
        <TamPencere etiket={`${seciliProfil.ad} profili`} kapat={kapat}>
          <ProfilPaneli
            kisi={seciliProfil}
            agac={agac}
            harita={harita}
            aktif={aktif}
            kapsam={kapsam}
            talepler={[...ozet.hepsi.values()]}
            kapat={kapat}
            sec={(id) => sec(id, false)}
            odakla={(id) => {
              kapat();
              kadrajla([id]);
            }}
            yolGoster={yolGoster}
            talepAc={() => setPencere("talepler")}
            islemler={islemler}
            geriAl={yoneticiMi ? (no) => sor(`#${no} numaralı işlemi geri al`) : undefined}
            calisiyor={api.calisiyor}
          />
        </TamPencere>
      )}
    </main>
  );
}
