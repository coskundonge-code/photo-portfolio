import { Metadata } from 'next'
import { SHARE_IMAGES } from '@/lib/seo'

const description =
  'Coşkun Dönge’nin fotoğraf galerisi: Kamboçya’dan Türkiye’ye, Vietnam’dan Brezilya’ya portreler, gündelik hayat, mimari ve doğa.'

export const metadata: Metadata = {
  title: 'Galeri',
  description,
  openGraph: {
    title: 'Galeri | Coşkun Dönge Photography',
    description,
    images: SHARE_IMAGES,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Galeri | Coşkun Dönge Photography',
    description,
    images: SHARE_IMAGES,
  },
  alternates: {
    canonical: 'https://www.coskundonge.com/gallery',
  },
}

export default function GalleryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
