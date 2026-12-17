# Seyir Defteri — proje notu

Bu klasör, coskundonge.com'un **Seyir Defteri** bölümünün (kişisel gezi haritası) kaynağıdır: özgün tasarım,
sunucusuz, tek sayfalık bir uygulama. Sitede `/seyir-defteri` adresinde, site menüsünün altındaki çerçevede çalışır.
Ayrıntı: [README.md](./README.md).

Kısa kurallar:

- Kaynak `src/`, gezi verisi `data/seed.json`, sitenin sunduğu sayfa `../public/seyir-defteri/app.html`.
  **`app.html` elle düzenlenmez**; `npm run build` üretir. Kaynağı ya da veriyi değiştirince yeniden üret ve
  üretilen dosyayı da commit et (`npm run check` güncel mi diye bakar). Sitenin derlemesi (`prebuild`) onu ayrıca
  kaynaktan yeniden üretir.
- Her değişiklikten sonra: `npm run build && npm test`. Çerçeve ya da adres eşitlemesine dokunduysan ayrıca
  `npm run test:embed` ve derlenip başlatılmış sitede `SD_HOST_URL=http://127.0.0.1:3000 npm run test:host`.
  Testler geçmeden teslim etme.
- Gezi verisi elle yazılmaz. Sahibi sitede (yönetici girişi açıkken) düzenler. Canlı kayıt kuruluysa
  (Supabase `travel_log`, `src/app-sync.js`, `../app/api/seyir-defteri/`) değişiklikler kendiliğinden kaydedilir;
  fotoğraflar ve canlı kayıt yokken her şey için yol: **Ayarlar → Yedeği indir**, ardından bu klasörde `npm ci`
  sonrası `npm run yayinla -- <yedek.json>`. Önce `--kuru` ile özeti sahibine göster, onayını al.
- Canlı kaydın sunucu tarafına dokunduysan (`../app/api/seyir-defteri/`, `../lib/travelLog.ts`, şemanın 16. bölümü)
  `test/live.mjs`'teki sahte sunucuyu da aynı sözleşmeye getir. Gerçek Supabase projesinde şema çalıştırmak ya da
  veri yazmak sahibinin işidir.
- **Bu depo herkese açıktır.** Yedek dosyaları, planlar ve özel notlar depoya girmez. Planlar varsayılan olarak
  yayınlanmaz (`--planlar` yalnızca sahibi açıkça isterse). Ülke notları yayınlanır; araç hangilerini yazar.
- `seed.rev` değerini elle değiştirme; yayın aracı yönetir (yanlış değer, sahibinin tarayıcısındaki
  düzenlemelerin kaybolmasına yol açar).
- Arayüz dili Türkçe; kısa ve doğrudan. Geziyi anlatan metinler birinci tekil kişiyle yazılır ("gittiğim").
- Kullanıcıdan gelen her metin HTML'e `esc()` ile girer; gömülen JSON'da `<` → `\u003c` (`jsafe`).
  `alert/confirm/prompt` kullanılmaz.
- Kaynak atıfları (Hakkında / Ayarlar penceresinin altı) tasarım değişse de görünür kalır.
- Başka sitelerin tasarımı, metni ya da görseli kopyalanmaz.
- Site geneline `X-Frame-Options: DENY` ya da `frame-ancestors 'none'` eklenirse bölüm boş görünür: uygulama
  sitenin kendi sayfasında, çerçevede açılır (`next.config.js`'teki `app.html` kuralı `frame-ancestors 'self'`).
- Canlıya çıkış sahibinin kararıdır: değişiklik bir dalda hazırlanır, `main`'e birleştirmeyi o onaylar.
