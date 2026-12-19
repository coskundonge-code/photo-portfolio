# Seyir Defteri

Kişisel gezi haritası: gidilen ülkeler, şehirler ve yerler dünya haritasında; ülke haritaları, istatistik
karnesi, gezi planları ve fotoğraf albümü. Sunucu gerektirmeyen, tek sayfalık, özgün bir web uygulamasıdır ve
[coskundonge.com/seyir-defteri](https://www.coskundonge.com/seyir-defteri) adresinde sitenin bir bölümü olarak
çalışır.

## Sitede nasıl durur

```
seyir-defteri/                 ← bu klasör: uygulamanın kaynağı, verisi, araçları, testleri
public/seyir-defteri/app.html  ← üretilen sayfa (elle düzenlenmez)
public/seyir-defteri/data/     ← harita, bölge, şehir ve bayrak verisi (ilk gereken anda yüklenir)
public/seyir-defteri/vendor/   ← d3 ve topojson (siteden sunulur, başka sunucuya istek atılmaz)
public/seyir-defteri/fonts/    ← yazı tipleri (lisans metinleriyle)
public/seyir-defteri/photos/   ← yayınlanan fotoğraflar (varsa)
app/seyir-defteri/             ← sitenin sayfası: menüyü çizer, uygulamayı menünün altındaki çerçeveye koyar
```

- Menü başlığı ve sayfa `lib/features.ts` içindeki `TRAVEL_LOG_ENABLED` ile açılıp kapanır.
- Ziyaretçi yalnızca görür; tarayıcısında hiçbir şey saklanmaz. Sitenin yönetici girişi açıkken
  (`localStorage.adminAuth`) aynı sayfada **Düzenle** düğmesi ve **Ayarlar** görünür.
- Canlı kayıt kuruluysa sahibinin değişiklikleri sunucuya kaydedilir (bkz. [Canlı kayıt](#canlı-kayıt)).
- Adres çubuğu bölümü taşır (`/seyir-defteri#karne`, `/seyir-defteri#ulke-tr`); bağlantı paylaşılabilir,
  tarayıcının Geri/İleri tuşları bölümler arasında gezer.
- İki görünüm vardır: `sade` (sitenin diliyle, varsayılan) ve `deniz` (ilk tasarım; adrese `?gorunum=deniz`
  eklenince). Sade görünüm sitenin galeri sayfasının dilini izler: nötr griler, köşeli biçim, DM Sans (metin, etiket) ve
  Cormorant Garamond (büyük sayılar, sayfa başlıkları; `--f-h`); yazı tipi dosyaları `fonts/` klasöründe (`src/fonts.css`).
- Sade görünümde harita **gece haritasıdır** (`src/map-gece.css`, `<html data-harita="gece">`): koyu zemin, gidilmemiş
  ülkeler açık gri, gezilenlerin hepsi tek amber ton (kademe yok); düz (Miller) izdüşüm, Antarktika kırpılır, çerçeve ve
  enlem-boylam ağı yoktur. Haritanın üstündeki bantta ülke, şehir, yer sayısı ve dünyanın yüzdesi yazar.
  - Renkler `map-gece.css`'in başındaki değişkenlerdedir (sitenin ortak paleti): `--vis` gezilen ülke (#d19a4a; her
    görünümde aynı, `style.css`'te de tanımlı; göstergedeki “Gezdim” örneği, karne ve ülke haritasındaki gidilen bölge de
    bunu kullanır), `--v1`…`--v4` amber vurgu tonları (#f4e4c6, #e6c48c, #c98f42, #8f5718; planda taraması, seçili bölge),
    `--night` levha (#161616), `--unseen` gidilmemiş ülke (#f5f5f5), `--edge` sınır çizgisi, `--pick` seçili ülke ve ev
    (altın #f3cb92), `--amber` açık zeminde vurgu (#b45309).
  - Eski gri harita: adrese `?harita=gri`. Kalıcı dönmek için `scripts/assemble.mjs`'te site `<html>` etiketinden
    `data-harita="gece"` kaldırılır (CSS'e dokunmak gerekmez).
  - Şehir ve yer işaretleri dünya görünümünde gizlidir; yakınlaşınca (×2,5) ya da haritadaki **işaretler**
    düğmesiyle görünür.
  - Bandın dili sitenin dil seçimini izler (sekmedeki `sessionStorage` içinde `language-storage` kaydı; seçim yoksa sitenin varsayılanı
    İngilizce). Uygulamanın geri kalanı Türkçedir.
- `public/seyir-defteri/app.html` adresi doğrudan açılırsa menülü sayfaya yönlendirilir
  (`next.config.js`); hata ayıklamak için `app.html?yalniz=1`.
- `app.html` depoda durur; sitenin `npm run build` komutu da (`prebuild`) onu her derlemede kaynaktan yeniden
  üretir (`node seyir-defteri/scripts/assemble.mjs --site`; yalnız Node'un kendi modülleri, kurulum gerekmez).

### Site sayfasıyla birlikte çalışma (çerçeve)

Geçmişin sahibi site sayfasıdır. Uygulamada bir sekmeye ya da ülkeye geçilince yeni kayıt site sayfasının
geçmişine yazılır (`history.pushState`); çerçeve yalnızca kendi adresini değiştirir (`location.replace`), kendi
geçmiş kaydı açmaz. Açılışta adres çubuğundaki bölüm geçerlidir. Geri/İleri, adrese elle yazılan bölüm ve
menüden yeniden "Seyir Defteri"ne basılması site sayfasından çerçeveye aktarılır.

- Uygulama tarafı: `src/app-core.js` (`hostAdopt`, `hostPush`, `hostSync`, `hostFollow`) ve `src/app-boot.js` (`go`).
- Site tarafı: `app/seyir-defteri/TravelLogFrame.tsx` (çerçeve, adres izleyici, Next.js'in tanımadığı geçmiş
  kayıtlarını işaretleme). Çerçeve `data-sd-host` taşır; uygulama yalnız bu işareti görürse site sayfasına bağlanır.
- `app.html` için `next.config.js`'te ayrı güvenlik başlıkları vardır (`Content-Security-Policy`:
  başka sunucuya istek yok, `frame-ancestors 'self'`; `X-Content-Type-Options: nosniff`).

## Canlı kayıt

Supabase'de şemanın 16. bölümü kuruluysa (`supabase-schema.sql` → `travel_log`) sahibinin değişiklikleri
(ülkeler, yerler, notlar, ad ve ev şehri, planlar) son dokunuştan ~1 sn sonra kendiliğinden sunucuya kaydedilir.

- **Ziyaretçi** sayfayı açınca `GET /api/seyir-defteri` sorar; yanıt sayfaya gömülü veriden (`seed.rev`) yeniyse
  onu gösterir. Bu kopyada plan yoktur. Tarayıcı her açılışta yeniden sorar; Vercel'in önbelleği en çok 10 sn
  saklar (`Vercel-CDN-Cache-Control`).
- **Sahibi** `GET/PUT /api/seyir-defteri/sahip` ile okur ve yazar. İstek yönetici oturumunun çereziyle gider
  (PR #8, Supabase Auth); yazma aynı kökenden, JSON ve en çok 1,5 MB olmalı, veri `SD.cleanState` denetiminden
  geçer. Veritabanında tabloya doğrudan yazılamaz; tek yol `travel_log_save()` (yalnızca yönetici, sürüm denetimli).
- **Sürüm:** her kayıt artan bir `rev` alır. Cihaz, en son gördüğü sürümü (`base`) gönderir. Arada başka bir cihaz
  kaydetmişse hiçbir şey yazılmaz (409) ve uygulama "İki farklı kayıt" penceresini açar: **Diğer cihazdakini al** ya
  da **Bu cihazdakini kaydet**. Değişiklik yokken sunucudaki yeni sürüm sessizce alınır.
- **Bağlantı yoksa** değişiklik tarayıcıda bekler; 3 / 10 / 30 / 60 sn arayla, internet gelince ve sekmeye
  dönülünce yeniden denenir. Üst çubuktaki rozet durumu söyler: Kaydediliyor · Kaydedildi · Kaydedilmedi · Çakışma.
- **Oturum yoksa** (yönetici bayrağı kalmış, oturum bitmiş) değişiklik gönderilmez; Ayarlar giriş önerir.
  `GET /sahip` bu durumda veri yerine `{ auth: 'oturum' | 'yetki' }` döner (konsola hata düşmesin diye 200).
- **Kurulu değilse** (`{ off: true }`) uygulama eski yoldan sürer (yedekle yayın, "Taslak" rozeti).
- **Fotoğraflar** canlı kayda girmez: eklendikleri cihazın IndexedDB'sinde durur; herkese açmak için yedekle yayın.
- Kod: `src/app-sync.js` (uygulama), `../app/api/seyir-defteri/` ve `../lib/travelLog.ts` (sunucu).
  Sınama: `test/live.mjs` (sahte sunucuyla, `npm test` içinde).

## Veriyi güncellemek (yedekle yayın)

Canlı kayıt kuruluysa bu yol yalnızca **fotoğrafları** yayınlamak için gerekir; yedek, sunucudaki son hâli
taşıyan cihazdan alınmalıdır. Canlı kayıt kurulu değilse sahibinin düzenlemeleri (fotoğraflar dahil) kendi
tarayıcısında durur; ziyaretçiler son **yayınlanan** hâli görür. Yayınlanmamış değişiklik varken sahibine
"Taslak" rozeti görünür.

1. Sitede yönetici girişi yap, Seyir Defteri'nde **Düzenle** ile değiştir.
2. **Ayarlar → Yedeği indir**: `seyir-defteri-yedek-YYYY-AA-GG.json` iner.
3. Depoda: `cd seyir-defteri && npm ci && npm run yayinla -- /tam/yol/yedek.json --kuru`
   (`npm ci` bu klasörün araçlarını kurar; bir kez yeter.)
   Araç ne değişeceğini özetler (ülke, şehir, not, plan, fotoğraf sayıları) ve hiçbir dosyaya dokunmaz.
   Özet doğruysa aynı komut `--kuru` olmadan çalıştırılır: `data/seed.json`, fotoğraflar ve `app.html` yenilenir.
   Seçenekler: `--planlar` (planları da yayınlar), `--fotografsiz` (fotoğrafları yayınlamaz).
4. Değişiklik commit edilip `main`'e alınınca yayına girer.

Kurallar: **planlar yayınlanmaz** (yalnızca `--planlar` verilirse); ülke notları yayınlanır (araç hangilerinin
herkese açılacağını yazar); yedek dosyası depoya konmaz — bu depo herkese açıktır.

**Ayarlar → Yayındaki hâle dön** o tarayıcıdaki bütün değişiklikleri (eklenen fotoğraflar dahil) siler.

## Geliştirmek

```bash
cd seyir-defteri
npm ci                 # derleme ve test araçları (site derlemesi için gerekmez)
npm run build          # src/ + data/  →  ../public/seyir-defteri/app.html  ve  dist/seyir-defteri.html
npm run check          # app.html güncel mi? (yazmaz; güncel değilse 1 ile çıkar)
npm test               # uçtan uca testler: yayın aracı, sahibinin akışları, site sürümü, canlı kayıt
npm run test:embed     # çerçeve içinde adres ve geçmiş eşitlemesi (yerel deneme sayfasında)
SD_HOST_URL=http://127.0.0.1:3000 npm run test:host   # gerçek sitede: menü, Geri/İleri, derin bağlantı
npm run shots          # ekran görüntüleri → test/out/
```

Chrome yolu farklıysa `CHROME_PATH` ver. `test:host` için site ayrıca derlenip başlatılmış olmalı
(`npm run build && npx next start` kökte); betik siteyi yalnızca gezer, hiçbir şey yayınlamaz.

`dist/seyir-defteri.html` her şeyi içinde taşıyan tek dosyadır (siteden bağımsız, çift tıklayıp açılır);
depoya girmez.

### Yapı

| Dosya | İş |
|---|---|
| `src/template.html`, `src/style.css`, `src/skin-sade.css` | sayfa iskeleti ve iki görünüm (`skin-sade.css` yalnızca site sürümünde) |
| `src/map-gece.css` | sade görünümün gece haritası ve sayı bandı (yalnızca site sürümünde; renkler başındaki değişkenlerde) |
| `src/shared.js` | düzey hesabı, bölge bulma, Türkçe arama, yedek temizliği (`SD.cleanState`) |
| `src/app-core.js` | kip (ziyaretçi / sahibi), durum, kayıt, fotoğraflar, site sayfasıyla adres eşitleme |
| `src/app-map.js`, `src/app-country.js`, `src/app-views.js` | harita, ülke sayfası, liste / karne / planlar / albüm / ayarlar |
| `src/app-sync.js` | canlı kayıt: otomatik kayıt, cihazlar arası eşitleme, çakışma, ziyaretçide güncel kopya |
| `src/app-boot.js` | gezinme, olaylar, açılış |
| `scripts/assemble.mjs` | kaynakları tek sayfada birleştirir (`site` ve `single` çıktıları; `--site`, `--check`) |
| `scripts/publish.mjs` | yedekten yayın (`npm run yayinla`) |
| `scripts/fetch-raw.mjs`, `scripts/build-data.mjs` | harita verisini kaynaklarından yeniden üretir (nadiren gerekir) |
| `test/` | `npm test` (`run.mjs`; canlı kayıt `live.mjs`), `embed.mjs`, `host.mjs`, `shot.mjs`; deneme verisi `test/fixtures/` |

Modül sistemi yoktur: `assemble.mjs`, `shared.js` + `app-*.js` dosyalarını sırayla tek bir işlevin içine koyar.

### Durum nesnesi

```
{ v:1, rev, t, owner:{name, home:{n,cc,lat,lng}},
  countries:{ "TR":{s:"v", lv?, note?} },                       // s:"v" = gezildi; lv = eski elle seçilen düzey (okunur, gösterilmez)
  places:[ {id, cc, n, lat, lng, k:"c"|"s", kind?, also?} ],    // c = şehir, s = yer
  plans:[ {id, title, when:"YYYY-AA"|"", note, ccs:[], stops:[{n,cc,lat,lng}]} ],
  cache:{ "TR":[dokunulanBölge, toplamBölge, otomatikDüzey] },
  nextId, phDel:[] }
```

- Tarayıcı kaydı: `localStorage` → `seyir-defteri:v1` (yalnızca sahibinde); fotoğraflar IndexedDB'de.
  Canlı kaydın durumu `seyir-defteri:v1:sync` → `{ base, saved }` (sunucudaki son bilinen sürüm, son kaydedilen düzenleme).
- Açılışta tarayıcıdaki kayıt, sayfaya gömülü yayın verisinden yeniyse (`kayıt.t >= seed.rev`) kayıt kullanılır.
- “Planda” durumu planlardan türetilir; istek listesi `id:"wish"` olan plandır.
- Gidilen ülkenin tek durumu vardır: **Gezdim** (`s:"v"`). Sahibi bunu ülke kartında ve ülke sayfasında tek düğmeyle
  açıp kapatır; ülkeye eklenmiş yer varsa kapatmadan önce sayfa içi şeritle sorulur (yerler de silinir).
- Düzey (1–4) yalnızca veride kalır, arayüzde gösterilmez: önbellekteki otomatik düzey ve ortak istatistik (`SD.travelStats`,
  sitenin Next.js sayfaları da kullanır) içindir. Eski kayıtlardaki `lv` okunur, dönüştürülmez. Hesap: ev ülkesi 4;
  2.500 km²'den küçük ülke 4; dokunulan bölge oranı ≥ %50 → 4; ≥ %25 ya da ≥ 8 yer → 3; ≥ %10 ya da ≥ 3 yer → 2; aksi 1.
  Ülke sayfası ve harita listesi kademe yerine ayak basılan bölge sayısını gösterir (“12/81 bölge”).

### Veri hakkında bilinmesi gerekenler

- Ülke kodları ISO 3166-1 alpha-2; iki özel kod: `XN` Kuzey Kıbrıs, `XK` Kosova. `ZZ` tartışmalı alan (çizilir, tıklanmaz).
- Fransa'nın denizaşırı bölgeleri, Svalbard ve Karayip Hollandası ayrı bölge sayılır; Somaliland Somali'ye katıldı.
- Kıtalar 7'li model; Türkiye, Kıbrıs ve Kuzey Kıbrıs bilerek Avrupa'da sayıldı.
- Arama Türkçe harfleri katlar (`SD.fold`): “isvic” → İsviçre. Büyük şehirlerin Türkçe adları da bulunur.

## Değiştirirken dikkat

- Kullanıcıdan gelen her metin HTML'e `esc()` ile girer. Sayfaya gömülen JSON'da `<` → `\u003c` (`jsafe`).
- `alert`, `confirm`, `prompt` kullanılmaz; onaylar sayfa içi şeritlerle alınır.
- Şablona eklenen her `<head>`/`<body>` çocuğu `data-sd` taşımalıdır (tek dosya çıktısı öbürlerini atar).
- Türkçe ekler sayıya göre değişir (`%17’si`, `6’sı`): `iyelik()` işlevini kullan ya da cümleyi eksiz kur.
- Telefonda harita büyütülmemişken tek parmak sayfayı kaydırır, iki parmak yakınlaştırır (bilerek).
- `localStorage` anahtarını ya da kayıt biçimini değiştirirsen eski kaydı dönüştür.
- Site geneline `X-Frame-Options: DENY` ya da `frame-ancestors 'none'` eklenirse bölüm boş görünür.
- Gece haritasının kuralları `:root[data-skin="sade"][data-harita="gece"]` altında durur; öbür görünümler
  (`?harita=gri`, `?gorunum=deniz`, tek dosya) değişmemeli (`node test/site.mjs 9` bakar).

## Açık fikirler

- Fotoğrafları da canlı kaydetmek (şimdilik cihazda durur, yedekle yayınlanır).
- TR/EN dil seçimi (site iki dilli; uygulamada şimdilik yalnızca haritanın üstündeki sayı bandı iki dilli).
- Gezi tarihleri ve yıllara göre zaman çizelgesi (veri modelinde tarih yok).

## Kaynaklar ve lisanslar

Harita: Natural Earth (kamu malı) · Şehirler: GeoNames, all-the-cities üzerinden (CC BY 4.0) ·
Ülke bilgileri: mledoze/countries (ODbL) · Bayraklar: country-flag-icons (MIT) · Çizim: D3 ve TopoJSON (ISC) ·
Yazı tipleri: DM Sans, Cormorant Garamond (sade görünüm), Barlow, Barlow Condensed, IBM Plex Mono (deniz görünümü)
(SIL OFL; lisans metinleri `public/seyir-defteri/fonts/`).

Atıflar uygulamada **Hakkında** (ziyaretçi) ve **Ayarlar** (sahibi) penceresinin altında yazar; tasarım değişse de kalmalıdır.
