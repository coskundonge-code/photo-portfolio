# 📸 Fotoğraf Portfolyö Sitesi - Kurulum Rehberi

Bu rehber, fotoğraf portfolyo ve satış sitenizi adım adım nasıl kuracağınızı anlatır.

## 📋 İçindekiler

1. [Gereksinimler](#gereksinimler)
2. [Supabase Kurulumu](#1-supabase-kurulumu)
3. [Vercel Kurulumu](#2-vercel-kurulumu)
4. [Domain Bağlama](#3-domain-bağlama)
5. [Admin Paneli Kullanımı](#4-admin-paneli-kullanımı)
6. [Özelleştirme](#5-özelleştirme)
7. [Sorun Giderme](#sorun-giderme)

---

## Gereksinimler

Kurulum için ihtiyacınız olanlar:
- ✅ E-posta adresi (Supabase ve Vercel için)
- ✅ GitHub hesabı (ücretsiz)
- ✅ Domain (isteğe bağlı, Vercel ücretsiz subdomain verir)
- ⏱️ Yaklaşık 20-30 dakika

---

## 1. Supabase Kurulumu

Supabase, fotoğraflarınızı ve veritabanınızı barındıracak ücretsiz bir platformdur.

### Adım 1.1: Hesap Oluşturun

1. [supabase.com](https://supabase.com) adresine gidin
2. **Start your project** butonuna tıklayın
3. GitHub ile giriş yapın (veya e-posta ile kayıt olun)

### Adım 1.2: Yeni Proje Oluşturun

1. **New Project** butonuna tıklayın
2. Bilgileri doldurun:
   - **Name**: `photo-portfolio` (veya istediğiniz bir isim)
   - **Database Password**: Güçlü bir şifre belirleyin ve **not alın!**
   - **Region**: `Frankfurt (eu-central-1)` - Türkiye'ye yakın
3. **Create new project** tıklayın
4. ~2 dakika bekleyin, proje oluşturulacak

### Adım 1.3: Veritabanı Tablolarını Oluşturun

1. Sol menüden **SQL Editor** seçin
2. **New query** tıklayın
3. `supabase-schema.sql` dosyasının içeriğini kopyalayıp yapıştırın
4. **Run** butonuna tıklayın (veya Ctrl/Cmd + Enter)
5. ✅ "Success" mesajını görmelisiniz

> Bu dosya tekrar tekrar çalıştırılabilir. Uygulama güncellendiğinde yeni sütun/tablo
> gerekiyorsa aynı dosyayı yeniden çalıştırmanız yeterlidir; mevcut verilere dokunmaz.

### Adım 1.4: Yönetici Hesabı

Admin paneline **e-posta + şifre** ile girilir. Şifre kodda ya da Vercel ayarlarında
tutulmaz: hesabı Supabase'de siz oluşturur, sonra veritabanına "bu kişi yönetici" dersiniz.

1. Sol menüden **Authentication** → **Users** → **Add user** → **Create new user**
   - **Email**: yönetici olarak kullanacağınız e-posta
   - **Password**: yeni ve güçlü bir şifre (başka hiçbir yerde kullanmadığınız)
   - **Auto Confirm User** işaretli olsun

   > **Eski panel şifresini kullanmayın.** Önceki sürümde admin şifresi sitenin koduna
   > yazılıydı. Site kodu ve bu depo herkese açık olduğu için o şifre **herkesçe biliniyor**
   > sayılmalıdır. Aynı şifreyi başka bir yerde de kullanıyorsanız orada da değiştirin.
2. **SQL Editor** → **New query** → aşağıdaki satırı **kendi e-postanızla** çalıştırın:

   ```sql
   select public.grant_admin('siz@ornek.com');
   ```

   Sonuç `Tamam: siz@ornek.com artık yönetici.` olmalı.
   - "Bu e-posta ile kayıtlı kullanıcı yok" derse 1. adımdaki e-postayı kontrol edin.
   - "function public.grant_admin does not exist" derse önce Adım 1.3'ü uygulayın.
3. Kontrol (isteğe bağlı) — aşağıdaki sorgu **boş** dönmelidir. Satır dönerse, giriş
   yapmamış ziyaretçilere yazma izni veren eski bir kural ya da korumasız bir tablo
   kalmış demektir:

   ```sql
   select 'herkese yazma izni: ' || schemaname || '.' || tablename || ' → ' || policyname as sorun
   from   pg_policies
   where  schemaname in ('public', 'storage')
   and    cmd <> 'SELECT'
   and    roles && array['anon', 'public']::name[]
   union all
   select 'RLS kapalı: public.' || c.relname
   from   pg_class c
   where  c.relnamespace = 'public'::regnamespace
   and    c.relkind = 'r'
   and    not c.relrowsecurity;
   ```

Bilmeniz gerekenler:

- Yönetici yetkisi **yalnızca** bu SQL komutuyla verilir; siteden ya da admin panelinden
  verilemez. Geri almak için: `select public.revoke_admin('siz@ornek.com');`
- Şifrenizi değiştirmek için: Supabase → **Authentication** → **Users** → kullanıcı
  satırındaki **⋯** menüsü → şifre sıfırlama (ya da sitedeki "Şifremi unuttum").
- Sitede üye olan herkes bir Supabase kullanıcısıdır ama yönetici **değildir**: yönetici
  olmayan bir hesap `/admin`'e giremez ve hiçbir içeriği değiştiremez.
- Supabase **Authentication** ayarlarında e-posta doğrulaması (**Confirm email**) açık
  kalsın. Üyeler siparişlerini e-posta adresleriyle görür; doğrulama kapatılırsa biri
  başkasının adresiyle kayıt olabilir.
- İçerik tablolarını (fotoğraf, proje, ürün, ayarlar) herkes okuyabilir, yalnızca yönetici
  değiştirebilir. Müşteri, sipariş ve üye kayıtlarını yalnızca yönetici görür.

### Adım 1.5: Fotoğraf Depolama (Cloudinary)

Fotoğraf dosyaları Supabase'de değil **Cloudinary**'de tutulur; Supabase yalnızca
fotoğrafların bağlantı ve bilgilerini saklar. Yönetim paneli dosyaları doğrudan
Cloudinary'ye yükler (`lib/cloudinary.ts`):

- Cloud name: `dgiak1uhc`
- Upload preset: `photo-portfolio` (**unsigned** olmalı)
- Klasör: `photo-portfolio`

Farklı bir Cloudinary hesabı kullanacaksanız `lib/cloudinary.ts` içindeki
`CLOUD_NAME` ve `UPLOAD_PRESET` değerlerini güncelleyin ve Cloudinary panelinde
unsigned bir upload preset oluşturun.

### Adım 1.6: API Anahtarlarını Alın

1. Sol menüden **Project Settings** (dişli ikonu) seçin
2. **API** sekmesine tıklayın
3. Şu değerleri not alın:
   - **Project URL**: `https://xxxxx.supabase.co`
   - **anon public** key: `eyJhbGciOi...` (uzun bir metin)

---

## 2. Vercel Kurulumu

Vercel, sitenizi ücretsiz olarak yayınlayacak platformdur.

### Adım 2.1: GitHub'a Kodu Yükleyin

1. [github.com](https://github.com) adresine gidin
2. Sağ üstten **+** > **New repository** tıklayın
3. Repository adı: `photo-portfolio`
4. **Private** seçin
5. **Create repository** tıklayın

Şimdi terminalde (veya GitHub Desktop ile):

```bash
# Proje klasörüne gidin
cd photo-portfolio

# Git'i başlatın
git init

# Dosyaları ekleyin
git add .

# Commit yapın
git commit -m "Initial commit"

# GitHub'a bağlayın (YOUR_USERNAME yerine GitHub kullanıcı adınızı yazın)
git remote add origin https://github.com/YOUR_USERNAME/photo-portfolio.git

# Yükleyin
git push -u origin main
```

### Adım 2.2: Vercel'e Bağlayın

1. [vercel.com](https://vercel.com) adresine gidin
2. **Start Deploying** > **Continue with GitHub** tıklayın
3. Vercel'in GitHub'a erişmesine izin verin
4. `photo-portfolio` reposunu seçin
5. **Import** tıklayın

### Adım 2.3: Environment Variables (Ortam Değişkenleri)

Deploy ekranında **Environment Variables** bölümünü bulun ve şunları ekleyin:

| Name | Value |
|------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL'niz |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon public key'iniz |
| `NEXT_PUBLIC_SITE_NAME` | Sitenizin adı |

> Admin şifresi için ortam değişkeni **yoktur**. Yönetici girişi Supabase kullanıcısıyla
> yapılır (Adım 1.4). Vercel'de eskiden kalma bir `ADMIN_PASSWORD` değişkeni varsa silebilirsiniz.

### Adım 2.4: Deploy

1. **Deploy** butonuna tıklayın
2. ~2-3 dakika bekleyin
3. ✅ Siteniz hazır! `https://photo-portfolio-xxx.vercel.app` gibi bir URL alacaksınız

---

## 3. Domain Bağlama

Kendi domain adresinizi kullanmak için:

### Vercel'de Domain Ekleme

1. Vercel dashboard'da projenizi seçin
2. **Settings** > **Domains** gidin
3. Domain adresinizi yazın (örn: `www.yourname.com`)
4. **Add** tıklayın

### DNS Ayarları

Domain sağlayıcınızda (GoDaddy, Namecheap, vb.) şu DNS kayıtlarını ekleyin:

```
Tip: A
Ad: @
Değer: 76.76.21.21

Tip: CNAME
Ad: www
Değer: cname.vercel-dns.com
```

⏱️ DNS değişiklikleri 24-48 saat sürebilir.

---

## 4. Admin Paneli Kullanımı

### Giriş

1. `https://your-site.com/admin` adresine gidin (ya da sitenin en altındaki **Admin** bağlantısına tıklayın)
2. Adım 1.4'te oluşturduğunuz yönetici **e-postası ve şifresiyle** giriş yapın
3. İşiniz bitince sol alttaki **Çıkış Yap** ile oturumu kapatın

Giriş yapılmadan `/admin` altındaki hiçbir sayfa açılmaz; doğrudan giriş sayfasına yönlendirilirsiniz.

### Fotoğraf Yükleme

1. **Photos** menüsüne gidin
2. Fotoğrafları sürükle-bırak ile yükleyin
3. Başlıkları düzenlemek için kalem ikonuna tıklayın
4. Sıralamayı değiştirmek için sürükleyin

### Proje Oluşturma

1. **Projects** menüsüne gidin
2. **New Project** tıklayın
3. İsim ve açıklama girin
4. Projeyi kaydedin
5. Photos bölümünden fotoğrafları projelere atayın

### Ürün/Fiyat Belirleme

1. **Products** menüsüne gidin
2. **New Product** tıklayın
3. Bir fotoğraf seçin
4. Fiyat ve edition türü belirleyin:
   - **Open Edition**: Sınırsız baskı
   - **Collector Edition**: Sınırlı sayıda (örn: 25 adet)
5. Kaydedin

### Hızlı Fiyat Değiştirme

Ürünler listesinde, fiyat kutusuna direkt yazıp değiştirebilirsiniz.

### Seyir Defteri (gezi haritası)

1. Yönetici olarak giriş yapın, sonra menüden **Seyir Defteri**'ni açın
2. **Düzenle** ile ülke, yer ve not ekleyin. Değişiklikler kendiliğinden kaydedilir ve birkaç saniye içinde
   ziyaretçilere görünür. Üstteki küçük rozet durumu gösterir: *Kaydediliyor*, *Kaydedildi*, *Kaydedilmedi*
3. **Planlar** yalnızca size görünür. **Fotoğraflar** şimdilik eklendikleri cihazda kalır
4. İki cihazda aynı anda farklı değişiklik yapılırsa "İki farklı kayıt" penceresi açılır; hangisinin
   kalacağını siz seçersiniz

> Bunun için Adım 1.3'teki `supabase-schema.sql` dosyasının güncel hâli çalıştırılmış olmalıdır
> (Seyir Defteri tablosu `travel_log`). Çalıştırılmamışsa bölüm çalışır, ama değişiklikler yalnızca o
> tarayıcıda kalır; Ayarlar'daki **Sitede yayınla** bölümü bunu söyler.

**Herkese açık sayfada** adınız, ev şehriniz ve gezi listeniz görünür.

---

## 5. Özelleştirme

### Renk Değiştirme

`tailwind.config.js` dosyasında:

```javascript
colors: {
  accent: {
    DEFAULT: '#C9A962', // Ana vurgu rengi (altın)
    // İstediğiniz renge değiştirin, örn: '#E63946' (kırmızı)
  }
}
```

### Logo/Site Adı

`app/page.tsx` ve `components/Navigation.tsx` dosyalarında:

```jsx
siteName="SİZİN İSMİNİZ"
```

### Hakkımda Bilgilerini Düzenleme

`app/about/page.tsx` dosyasını düzenleyin.

### İletişim Bilgilerini Düzenleme

`app/contact/page.tsx` ve `components/Footer.tsx` dosyalarını düzenleyin.

---

## Sorun Giderme

### "Fotoğraflar yüklenmiyor"

- Fotoğraflar Cloudinary'ye yüklenir (Adım 1.5): upload preset **unsigned** mı?
- RAW dosyalar ve Hakkımda görseli Supabase Storage'daki `photos` bucket'ına yüklenir:
  bucket var mı ve **public** mi? (Yükleme yalnızca yönetici oturumuyla yapılabilir.)
- Browser console'da hata mesajını kontrol edin

### "Admin paneline giremiyorum"

Giriş ekranındaki mesaja göre:

- **"E-posta veya şifre hatalı"** — Supabase → Authentication → Users'ta bu e-postayla
  bir kullanıcı var mı? Şifreyi oradan sıfırlayabilirsiniz.
- **"Bu hesabın yönetici yetkisi yok"** — Adım 1.4'teki `grant_admin` komutunu çalıştırın.
- **"Yönetici girişi henüz kurulmamış"** — `supabase-schema.sql` dosyasını SQL Editor'de
  çalıştırın (Adım 1.3), ardından Adım 1.4'ü uygulayın.
- **"E-posta adresi henüz doğrulanmamış"** — kullanıcıyı Supabase → Authentication → Users
  ekranından onaylayın (ya da "Auto Confirm User" işaretli olarak yeniden oluşturun).
- Giriş yaptıktan sonra yine giriş ekranına dönüyorsanız tarayıcınızın bu site için
  çerezleri engellemediğinden emin olun.

### "Admin panelinde kaydetme / silme çalışmıyor"

- Oturumunuz sona ermiş olabilir: **Çıkış Yap** deyip yeniden giriş yapın.
- Hesabınız hâlâ yönetici mi? SQL Editor'de:
  `select u.email from public.admin_users a join auth.users u on u.id = a.user_id;`

### "Veriler görünmüyor"

- Supabase SQL şemasını çalıştırdınız mı?
- `NEXT_PUBLIC_SUPABASE_URL` ve `NEXT_PUBLIC_SUPABASE_ANON_KEY` doğru mu?

### "Mağaza boş / ürün eklenemiyor / üye kaydı çalışmıyor"

- Veritabanı şeması uygulamanın gerisinde kalmış olabilir. `supabase-schema.sql`
  dosyasını SQL Editor'da yeniden çalıştırın (güvenlidir, verileri silmez).
- Ayrıntılar: `docs/VERITABANI-ONARIM.md`

### "Supabase projesi duraklatıldı (paused)"

- Ücretsiz plan 7 gün boyunca istek gelmeyen projeleri duraklatır; uzun süre
  duraklatılan projeler silinebilir. Supabase panelinden **Restore** yapın ve
  düzenli yedek alın (Database → Backups).

### "Site yavaş açılıyor"

- İlk açılışta biraz beklemesi normal (cold start)
- Fotoğrafları optimize edin (WebP formatı, max 2000px genişlik)

---

## Maliyet

| Hizmet | Ücretsiz Plan Limitleri | Ücretli |
|--------|------------------------|---------|
| **Supabase** | 500MB veritabanı, 1GB storage | $25/ay'dan başlıyor |
| **Vercel** | 100GB bandwidth/ay | $20/ay'dan başlıyor |
| **Domain** | - | ~$10-15/yıl |

Başlangıç için ücretsiz planlar fazlasıyla yeterli!

---

## Destek

Sorularınız için:
- GitHub Issues açabilirsiniz
- Vercel ve Supabase'in kendi dökümantasyonlarına bakabilirsiniz

🎉 **Siteniz hazır! Başarılar!**
