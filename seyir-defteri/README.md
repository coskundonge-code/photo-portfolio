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
- Adres çubuğu bölümü taşır (`/seyir-defteri#karne`, `/seyir-defteri#ulke-tr`); bağlantı paylaşılabilir,
  tarayıcının Geri/İleri tuşları bölümler arasında gezer.
- İki görünüm vardır: `sade` (sitenin diliyle, varsayılan) ve `deniz` (ilk tasarım; adrese `?gorunum=deniz`
  eklenince).
- Sade görünümde harita **gece haritasıdır** (`src/map-gece.css`, `<html data-harita="gece">`): koyu zemin, gidilmemiş
  ülkeler beyaz, gidilenler keşif derinliğine göre dört mavi ton; düz (Miller) izdüşüm, Antarktika kırpılır, çerçeve ve
  enlem-boylam ağı yoktur. Haritanın üstündeki bantta ülke, şehir, yer sayısı ve dünyanın yüzdesi yazar.
  - Renk tek yerden değişir: `map-gece.css`'in başındaki `--ton` (dört ton ondan türetilir; eski tarayıcılar için
    `--v1`…`--v4` sabitleri de orada).
  - Eski gri harita: adrese `?harita=gri`. Kalıcı dönmek için `scripts/assemble.mjs`'te site `<html>` etiketinden
    `data-harita="gece"` kaldırılır (CSS'e dokunmak gerekmez).
  - Şehir ve yer işaretleri dünya görünümünde gizlidir; yakınlaşınca (×2,5) ya da haritadaki **işaretler**
    düğmesiyle görünür.
  - Bandın dili sitenin dil seçimini izler (sitenin `language-storage` kaydı; seçim yoksa sitenin varsayılanı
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

## Veriyi güncellemek (yayınlamak)

Sahibinin düzenlemeleri (fotoğraflar dahil) kendi tarayıcısında durur; ziyaretçiler son **yayınlanan** hâli görür.
Yayınlanmamış değişiklik varken sahibine "Taslak" rozeti görünür.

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
npm test               # uçtan uca testler: yayın aracı, sahibinin akışları, site sürümü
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
| `src/map-gece.css` | sade görünümün gece haritası ve sayı bandı (yalnızca site sürümünde; renk `--ton`) |
| `src/shared.js` | düzey hesabı, bölge bulma, Türkçe arama, yedek temizliği (`SD.cleanState`) |
| `src/app-core.js` | kip (ziyaretçi / sahibi), durum, kayıt, fotoğraflar, site sayfasıyla adres eşitleme |
| `src/app-map.js`, `src/app-country.js`, `src/app-views.js` | harita, ülke sayfası, liste / karne / planlar / albüm / ayarlar |
| `src/app-boot.js` | gezinme, olaylar, açılış |
| `scripts/assemble.mjs` | kaynakları tek sayfada birleştirir (`site` ve `single` çıktıları; `--site`, `--check`) |
| `scripts/publish.mjs` | yedekten yayın (`npm run yayinla`) |
| `scripts/fetch-raw.mjs`, `scripts/build-data.mjs` | harita verisini kaynaklarından yeniden üretir (nadiren gerekir) |
| `test/` | `npm test` (`run.mjs`), `embed.mjs`, `host.mjs`, `shot.mjs`; deneme verisi `test/fixtures/` |

Modül sistemi yoktur: `assemble.mjs`, `shared.js` + `app-*.js` dosyalarını sırayla tek bir işlevin içine koyar.

### Durum nesnesi

```
{ v:1, rev, t, owner:{name, home:{n,cc,lat,lng}},
  countries:{ "TR":{s:"v", lv?, note?} },                       // s:"v" = gidildi; lv = elle seçilen düzey (1–4)
  places:[ {id, cc, n, lat, lng, k:"c"|"s", kind?, also?} ],    // c = şehir, s = yer
  plans:[ {id, title, when:"YYYY-AA"|"", note, ccs:[], stops:[{n,cc,lat,lng}]} ],
  cache:{ "TR":[dokunulanBölge, toplamBölge, otomatikDüzey] },
  nextId, phDel:[] }
```

- Tarayıcı kaydı: `localStorage` → `seyir-defteri:v1` (yalnızca sahibinde); fotoğraflar IndexedDB'de.
- Açılışta tarayıcıdaki kayıt, sayfaya gömülü yayın verisinden yeniyse (`kayıt.t >= seed.rev`) kayıt kullanılır.
- “Planda” durumu planlardan türetilir; istek listesi `id:"wish"` olan plandır.
- Düzey: ev ülkesi 4; 2.500 km²'den küçük ülke 4; dokunulan bölge oranı ≥ %50 → 4; ≥ %25 ya da ≥ 8 yer → 3;
  ≥ %10 ya da ≥ 3 yer → 2; aksi 1 (Uğradım, Gördüm, Gezdim, Avucumun içi). Sahibi ülke sayfasından elle de seçebilir.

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

- Düzenlemeyi siteden doğrudan yayınlamak (şimdilik yedek dosyası üzerinden).
- TR/EN dil seçimi (site iki dilli; uygulamada şimdilik yalnızca haritanın üstündeki sayı bandı iki dilli).
- Gezi tarihleri ve yıllara göre zaman çizelgesi (veri modelinde tarih yok).

## Kaynaklar ve lisanslar

Harita: Natural Earth (kamu malı) · Şehirler: GeoNames, all-the-cities üzerinden (CC BY 4.0) ·
Ülke bilgileri: mledoze/countries (ODbL) · Bayraklar: country-flag-icons (MIT) · Çizim: D3 ve TopoJSON (ISC) ·
Yazı tipleri: Barlow, Barlow Condensed, IBM Plex Mono (SIL OFL; lisans metinleri `public/seyir-defteri/fonts/`).

Atıflar uygulamada **Hakkında** (ziyaretçi) ve **Ayarlar** (sahibi) penceresinin altında yazar; tasarım değişse de kalmalıdır.
