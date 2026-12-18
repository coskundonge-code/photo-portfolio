import { Metadata } from 'next'
import { SHARE_IMAGES } from '@/lib/seo'

const description =
  'Fotoğraflar, kullanım izni, sergi ve iş birlikleri için Coşkun Dönge’ye yazın.'

export const metadata: Metadata = {
  title: 'İletişim',
  description,
  openGraph: {
    title: 'İletişim | Coşkun Dönge Photography',
    description,
    images: SHARE_IMAGES,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'İletişim | Coşkun Dönge Photography',
    description,
    images: SHARE_IMAGES,
  },
  alternates: {
    canonical: 'https://www.coskundonge.com/contact',
  },
}

export default function ContactLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
