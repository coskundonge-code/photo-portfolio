# Seyir Defteri fotoğraf atlası

Ana sayfa `/` etkileşimli dünya küresini açar. Harita, Galeri, Hakkında ve İletişim üst menüdedir. Fareyle sürükleyerek veya oklarla döndürün. İmlecin altında yakınlaşmak için tekerleği kullanın. Dokunmatik ekranda iki parmakla ölçeği değiştirin. Fotoğraf makinesi simgesi kapakları gizler. Başlangıç görünümü için sıfırlama düğmesine veya Home tuşuna basın. Tam ekran görünümünden Esc ile çıkılır.

- Ülkeye, altın noktaya ya da kapağa basınca ülke açılır. Yaklaşınca durak adları ve rota bağlantıları görünür. Kayıtlı gezi yoksa ülkenin klasik bölge haritası açılır.
- Ayrıntılı fotoğraf atlası `/seyir-defteri/atlas`, klasik harita `/seyir-defteri#harita`, karne `/seyir-defteri/atlas#stats` ve eski ülke bağlantıları korunur. Atlas anahtarı kapalıyken küre klasik ülke adreslerine gider.
- Galeri `/gallery` açılışta herkese açık portföyü ve yayımlanmış gezi bölümlerindeki ek kareleri gösterir. Eski `/work` bağlantıları sorgularıyla birlikte Galeri’ye gider. Öne çıkanlar, projeler, varsa konu seçenekleri ve çerçeveli görünüm isteğe bağlıdır. Her seçki için slayt gösterisi kullanılabilir.
- Yerel önizlemede **Tümü** 101 portföy kaydını açar. **Ayıklanmış** önceki incelemede tekrar veya sorunlu olarak işaretlenen 16 kaydı gizleyerek kalan 85 kareyi gösterir. Kaynak dosyalar değişmez. Canlı fotoğraf sayısı sunucudaki güncel kayıtlarla belirlenir.

### Küre kaynakları

Küre dokuları NASA Earth Observatory tarafından sunulan [Blue Marble Next Generation, Temmuz 2004, topografya ve batimetri](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/) ve [Black Marble 2016, gri tonlu gece ışıkları](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) dosyalarıdır. Yerel kopyaları `public/earth/relief.jpg` ve `public/earth/lights.jpg` içindedir. Renk ve ışıklandırma tarayıcıda uygulanır. Ülke sınırları Seyir Defteri ile aynı Natural Earth verisini kullanır.

## Ortak menü

- **Keşfet** fotoğraf atlası, küre, uydu, konumlu kareler ve zaman çizelgesini açar.
- **Haritam** mevcut haritanın kendisini açar. İşaretler, kıtalar, zoom, tanışıklık, bölge sınırları ve ülke listesi korunur. Ziyaret edilmiş bir ülkede **Gezi defterini aç** ile fotoğraf hikâyesine geçilir.
- **Yolculuklar** ülke ve şehir aramasıyla rota ve bölge sayfalarına bağlanır. **Fotoğraflar** albümdeki filtrelenmiş seçkiyi de oynatır.
- **Karnem** klasik 10 bölümü ortak hesaplama işlevi üzerinden üretir. Karne içinde **Klasik görünüm** özgün arayüzü açar. Gezi ve çekim verileri, UNESCO eşleşmeleri ve başkentler aynı sayfadadır.
- **Planlarım** ve cihaz albümü yalnızca sahip görünümündedir. Özel kayıtlar için mevcut sunucu yetki denetimi geçerlidir.

## Yerel inceleme

1. Proje kökünde `npm ci` ve `npm --prefix seyir-defteri ci` çalıştırın.
2. Windows’ta `tools/atlas-ac.cmd` dosyasını açın veya `npm run atlas:preview` ile [Türkçe ana sayfayı](http://127.0.0.1:3417/?dil=tr) ve [Atölye’yi](http://127.0.0.1:3417/seyir-defteri/atolye) açın. Komut yalnızca 127.0.0.1 üzerinde çalışır. 3417 siteye, 48631 yazma kabul etmeyen yerel örnek verilere aittir. Fotoğraflar ve harita katmanları tarayıcıdan internete erişir.
3. Yerel taslak ve yerel önizleme aynı tarayıcı profilinde ayrı saklanır. Ülke seçin, değiştirin, **Taslağı kaydet** düğmesini kullanın. **Önizlemeye aktar** ve **Yerel kaydı uygula** yalnızca o tarayıcıdaki önizlemeyi değiştirir. Tarayıcı alanı sınırlıdır. Orijinal dosyalarınızı koruyun.
4. Yerel varsayılan albüm 31 aday kareyi de gösterir. Ülke ve durak onayı ayrı anlam taşır. Yalnız ülke onayı alan kareler haritada yer almaz. Kamboçya’daki dört Angkor Wat ve Brezilya’daki iki Rio karesi görsel eşleşmeyle bilinen duraklara bağlandı. İşaretler durak merkezleridir, fotoğrafçının GPS koordinatları değildir.
5. Ülke sayfalarında **Geziyi oynat** fotoğrafları seçki sırasında tam ekran açar. En az iki kare gerekir. İleri ve geri için ok tuşlarını veya kaydırmayı, duraklatmak için boşluk tuşunu kullanın. Kontroller saklandığında dokunun veya fareyi oynatın. Ekranı doldururken fotoğrafın kenarları kırpılabilir. **Tüm kadrajı göster** özgün kompozisyonu korur. Tam ekranı desteklemeyen tarayıcılarda gösteri görünür pencereyi kaplar. **Rotayı gör** harita ve durakları ayrı açar. Türkiye’de **Tüm duraklar** 17 kaydı tarihsel rota çizmeden açar. Gezi günleri, ulaşım türü ve kaydedilmiş mesafe yalnızca tarihli gezi eklenirse hesaplanır. Çekim tarihi tek başına bir gezi kaydı oluşturmaz.

Kamboçya sayfasında 12 kare, Türkiye’de konumu onay bekleyen 8 kare var. Japonya için kişisel arşivde doğrulanmış bir fotoğraf yok. [Manuel Cosentino’nun Fuji fotoğrafı](https://unsplash.com/photos/chureito-pagoda-and-mount-fuji-n--CMLApjfI) yalnız yerel önizleme kapağıdır. Japonya’da albüm ve istatistiklere girmez. Seyir Defteri ülke ve durak verileri, Natural Earth, GeoNames, [OpenStreetMap](https://www.openstreetmap.org/copyright) ve [NASA Blue Marble](https://svs.gsfc.nasa.gov/2915/) harita görünümlerine kaynaklık eder.

## Büyük fotoğraf arşivi

Python 3.11 veya üstüyle proje kökünde bir kez `python -m pip install -r tools/atlas-requirements.txt` çalıştırın. Sonra örneğin `npm run atlas:scan -- "D:\Geziler"` komutunu kullanın. İlk çalıştırma [CLIP modelini](https://huggingface.co/Xenova/clip-vit-base-patch32) indirir ve dosya özetlerini kontrol eder. Görseller analiz için bilgisayardan çıkmaz. Sekizli gruplar SQLite’a kaydedilir. Aynı komut daha önce analiz edilmiş dosyaları SHA-256 eşleşmesiyle bulur.

- Girdi olarak JPEG, WebP, PNG, AVIF, TIFF ve HEIF ailesi taranır. Biçim desteği bilgisayardaki çözücülere bağlıdır. Atölye doğrudan JPEG, PNG, WebP ve AVIF alır. Diğer biçimler için web kopyası çıkarıp bu kopyaları tarayın. Değişen dosyanın özeti de değişir.
- Sonuç `.atlas-preview/secki.json` dosyasındadır. Her tarama bu listeyi son seçilen klasör için yeniler. Yerel dizin ve model Git dışında tutulur. Rapora tam GPS veya klasör yolu yazılmaz. Dosya adları ve çekim bilgileri bulunduğu için raporu özel tutun.
- Atölye → Arşiv altında önce **AI listesi**, sonra aynı fotoğrafları seçin. Ülke adaylarına bakın. Hızlı seçim en yüksek sıralı 12 uygun kareyi işaretler. Liste, tekrarlar ve aşırı koyu veya tekdüze kareler için uyarı verir. Büyük arşivi ülke ya da çekim günü bazında parçalara ayırarak inceleyebilirsiniz.
- Sıralama, ışık ve kompozisyona ilişkin metinlerle görüntü benzerliğinden üretilir. Sanatsal değer veya konum için kesin ölçü değildir. GPS varsa 25 km içindeki en yakın kayıt, yoksa sınırlı sayıdaki belirgin yerin görsel eşleşmesi önerilir. Her öneri onaysız başlar. Şüpheli konumu boş bırakın.
- **Taslağa ekle** ile seçilen kareler ülkeye alınır. Türkçe ve İngilizce başlıkları, konumu ve kapağı gözden geçirin. Konumu değiştirmek onayı kaldırır. Bir ülke seçkisi en fazla 600 kare içerir.

## Gerçek ortama geçiş

Yayın ayrı bir adımdır. Önizleme komutu taşıma, canlı kayıt veya dağıtım yapmaz.

1. Önce ayrı bir test veritabanında ana şemadaki `is_admin()` ile Seyir Defteri tablolarını doğrulayın. [Atlas SQL dosyasını](atlas-migration.sql) orada çalıştırın. Mevcut gezi defteri tablosuna yazmaz. Taslak ve yayın kapıları ayrı tutulur. Eski sürümle kayıtta 409 döner.
2. Test ortamında `NEXT_PUBLIC_ATLAS_ENABLED=1` ile tekrar derleyin. Gerçek uygulama ortamında `ATLAS_LOCAL_PREVIEW` tanımlamayın. Örnek sunucu adresini ve anahtarını taşımayın. Gerçek test hesabıyla yönetici, üye ve anonim okumayı sınayın. Normal yönetim adresi `/admin/seyir-defteri`.
3. Gerçek yönetimde yeni dosyaları taslağa eklemek EXIF ve GPS içermeyen JPEG kopyalarını Cloudinary’ye gönderir. Bu dosyalar bağlantıyı bilenlere açıktır. Yayınlama onayı yalnızca sitedeki görünürlüğü belirler. Özel kareleri yerel incelemede tutun.
4. Ülke metinleri ve gezi kayıtları da yayınlanır. Özel notları burada tutmayın. Önizlemede gösterilen Türkiye adayları ve Japonya örneği canlı seçkinin dışındadır. Konumu teyit edilmiş portföy kareleri, ülke için yayımlanmış bir kayıt yoksa başlangıç seçkisidir.
5. Yayın onayı sonrası aynı kontrolleri gerçek ortamda tekrarlayın. Atlas bayrağı kapalı bir derleme klasik arayüze döner ve kayıtları korur.

## Doğrulama

- Windows’ta site derlemesi için Node 20.18.1 kullanıldı. Next 14’teki mevcut ikon üreticisi Node 24 ile bu makinede URL hatası verdi. Derleme ve geliştirme sunucusunu aynı klasörde aynı anda çalıştırmayın.
- Yeni tarayıcı denetimi için yerel önizleme açıkken Node 24 ve Chrome ile `npm run atlas:test` ve `npm run earth:test` çalıştırın. Gerekiyorsa `CHROME_PATH` ile Chrome dosyasını belirtin.
- Klasik uygulama kontrolleri `npm run seyir:test` ve `npm --prefix seyir-defteri run test:embed` komutlarıdır. Atlas bayrağı kapalı klasik derlemede `SD_HOST_URL` değerini yerel sunucunun köküne ayarladıktan sonra `npm --prefix seyir-defteri run test:host` çalıştırın.
