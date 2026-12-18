// Sayfa başlıkları, açıklamalar ve paylaşım önizlemesi (WhatsApp, Instagram, X…) için ortak bilgiler.
// Bir sayfa kendi openGraph alanını yazınca kökteki görsel kaybolur; bu yüzden her sayfa SHARE_IMAGES'ı ekler.

export const SITE_URL = 'https://www.coskundonge.com';
export const SITE_NAME = 'Coşkun Dönge Photography';

export const SITE_DESCRIPTION =
  'Coşkun Dönge’nin seyahat ve belgesel fotoğrafları: dünya haritasında ülke ülke yolculuklar, şehirler ve fotoğraf galerisi.';

// Paylaşım görseli: Kamboçya bölümünün kapağı (Angkor Wat). Cloudinary 1200×630 boyutunda keser.
export const SHARE_IMAGE = {
  url: 'https://res.cloudinary.com/dgiak1uhc/image/upload/c_fill,g_auto,w_1200,h_630,f_jpg,q_80/v1772218751/photo-portfolio/fk3wolv8sruqgjzz05th.jpg',
  width: 1200,
  height: 630,
  alt: 'Angkor Wat önünde turuncu giysili bir keşiş · Coşkun Dönge',
};
export const SHARE_IMAGES = [SHARE_IMAGE];
