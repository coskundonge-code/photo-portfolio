# Coşkun Dönge — Photo Portfolio

Fine-art fotoğraf portfolyosu ve baskı mağazası. Canlı site: https://www.coskundonge.com

## Yığın

| Katman | Teknoloji |
|---|---|
| Uygulama | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS |
| Veritabanı / Auth | Supabase (PostgreSQL + Supabase Auth) |
| Görsel depolama | Cloudinary (unsigned upload) |
| Barındırma | Vercel (`photo-portfolio-5spd`, üretim dalı `main`) |

## Geliştirme

```bash
npm ci
cp .env.local.example .env.local   # NEXT_PUBLIC_SUPABASE_URL ve NEXT_PUBLIC_SUPABASE_ANON_KEY
npm run dev                        # http://localhost:3000
npm run build && npm start         # üretim derlemesi
```

## Veritabanı

Şema tek dosyadadır: [`supabase-schema.sql`](./supabase-schema.sql). Dosya **idempotent**'tir:
boş bir projede sıfırdan kurar, mevcut bir projede yalnızca eksik sütun/tablo/politikaları ekler.
Supabase Dashboard → SQL Editor → dosyanın tamamını yapıştır → Run.

Ekim 2026'da yaşanan veri kaybı ve geri yükleme sonrası yapılması gerekenler için:
[`docs/VERITABANI-ONARIM.md`](./docs/VERITABANI-ONARIM.md)

İlk kurulum rehberi: [`KURULUM-REHBERI.md`](./KURULUM-REHBERI.md)

## Yönetici girişi ve yetkiler

`/admin` yalnızca geçerli bir **Supabase Auth oturumu** olan yöneticiye açılır; kodda ya da
ortam değişkenlerinde şifre yoktur.

- **Sayfa koruması:** `middleware.ts` her `/admin/*` isteğinde oturum çerezini Supabase'e
  doğrulatır ve veritabanındaki `public.is_admin()` fonksiyonuna sorar.
- **Veri koruması (asıl sınır):** RLS politikaları. İçerik tablolarını herkes okuyabilir,
  yalnızca yönetici yazabilir; müşteri / sipariş / üye tabloları yalnızca yöneticiye
  (üyeler kendi kayıtlarına) açıktır. Sitedeki anon anahtarla hiçbir tablo değiştirilemez.
- **Kim yönetici?** `public.admin_users` tablosundaki kullanıcılar. Bu tabloya API'den
  yazılamaz; yalnızca Supabase SQL Editor'den değiştirilir.

Yönetici hesabı oluşturma (bir kez):

1. Supabase → Authentication → Users → **Add user** (e-posta + yeni, güçlü bir şifre;
   "Auto Confirm User" işaretli).
2. SQL Editor'de `supabase-schema.sql` dosyasını çalıştırın.
3. SQL Editor'de: `select public.grant_admin('yonetici@ornek.com');`

Yetkiyi geri almak için: `select public.revoke_admin('yonetici@ornek.com');`
Ayrıntılı anlatım: [`KURULUM-REHBERI.md`](./KURULUM-REHBERI.md) → "Yönetici Hesabı".

> `localStorage.adminAuth` yalnızca bir görünüm bayrağıdır (giriş yapınca yazılır, çıkışta
> silinir); hiçbir yetki vermez. Seyir Defteri, **Düzenle** ve **Ayarlar** düğmelerini bu
> bayrağa göre gösterir; düzenlemeler tarayıcıda kalır, sunucuya yazılmaz.

## Dizin yapısı

```
app/            Sayfalar (App Router): /, /work, /shop, /shop/[id], /about, /contact, /seyir-defteri, /checkout, /account, /admin/*
components/     Navigation, Footer, HomeGallery, MasonryGrid, Lightbox, CartDrawer, AuthModal
middleware.ts   /admin/* için sunucu tarafı oturum kontrolü
lib/            supabase.ts (veri katmanı), cloudinary.ts (yükleme), auth.tsx (üye oturumu),
                store.ts (yönetici girişi), adminSession.ts (sunucu tarafı yönetici kontrolü), language.ts
lib/translations/  en.json, tr.json
supabase-schema.sql  Veritabanı şeması (idempotent)
docs/           Operasyon belgeleri
seyir-defteri/  Seyir Defteri uygulamasının kaynağı, verisi, araçları ve testleri
public/seyir-defteri/  Seyir Defteri'nin sunulan dosyaları (app.html üretilir, elle düzenlenmez)
```

## Seyir Defteri

Menüdeki **Seyir Defteri** başlığı (`/seyir-defteri`) kişisel gezi haritasıdır: gidilen ülkeler, şehirler ve yerler.
Sitenin sayfası (`app/seyir-defteri/`) yalnızca menüyü çizer; uygulama menünün altındaki çerçevede
`public/seyir-defteri/app.html` olarak çalışır. Kaynak ve ayrıntılı açıklama: [`seyir-defteri/README.md`](./seyir-defteri/README.md).

- Aç/kapat: `lib/features.ts` → `TRAVEL_LOG_ENABLED`.
- Ziyaretçi yalnızca görür. Yönetici girişi açık tarayıcıda aynı sayfada **Düzenle** ve **Ayarlar** çıkar.
- **Canlı kayıt:** Supabase'de `supabase-schema.sql` (bölüm 16, `travel_log`) kuruluysa sahibinin değişiklikleri
  kendiliğinden kaydedilir, öbür cihazlarına geçer ve ziyaretçilere ~10 sn içinde ulaşır. Sunucu tarafı:
  `app/api/seyir-defteri/` (herkese açık okuma; `/sahip` yönetici okuma/yazma) ve `lib/travelLog.ts`.
  Planlar özel kalır; fotoğraflar canlı kayda girmez (cihazda durur).
- Fotoğrafları yayınlamak için (ya da canlı kayıt kurulu değilse) eski yol: **Ayarlar → Yedeği indir**, ardından
  `seyir-defteri/` klasöründe `npm ci` ve `npm run yayinla -- <yedek.json>` (önce `--kuru` ile özet).
- Planlar varsayılan olarak yayınlanmaz. Yedek dosyaları depoya konmaz (depo herkese açıktır).
- `npm run build` önce `app.html` dosyasını kaynaktan yeniden üretir (`prebuild`); bunun için ek paket gerekmez.

## Seyir Defteri fotoğraf atlası

[Kurulum, yerel önizleme ve arşiv taraması](docs/seyir-atlasi.md) için proje kökünde `npm run atlas:preview` çalıştırın. Windows’ta `tools/atlas-ac.cmd` önizlemeyi açar. Atlas seçeneği kapalı olduğunda klasik sürüm çalışır. Yönetim için ana şemaya ek olarak [atlas tabloları](docs/atlas-migration.sql) gerekir.

## Dallar

- `main` — canlı (Vercel bu dalı izler)
- `coskun` — günlük çalışma rafı (Vercel izlemez)
