import { Metadata } from 'next'
import { SHARE_IMAGES } from '@/lib/seo'

const description =
  'Coşkun Dönge kimdir: fotoğrafa bakışı, yolculukları ve iletişim bilgileri.'

export const metadata: Metadata = {
  title: 'Hakkımda',
  description,
  openGraph: {
    title: 'Hakkımda | Coşkun Dönge Photography',
    description,
    images: SHARE_IMAGES,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Hakkımda | Coşkun Dönge Photography',
    description,
    images: SHARE_IMAGES,
  },
  alternates: {
    canonical: 'https://www.coskundonge.com/about',
  },
}

export default function AboutLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
