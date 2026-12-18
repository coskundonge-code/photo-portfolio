import type { Metadata } from 'next'
import './globals.css'
import Providers from '@/components/Providers'
import { SHARE_IMAGES, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from '@/lib/seo'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Coşkun Dönge · Fotoğraf',
    template: '%s | Coşkun Dönge Photography',
  },
  description: SITE_DESCRIPTION,
  keywords: ['Coşkun Dönge', 'fotoğraf', 'seyahat fotoğrafçılığı', 'belgesel fotoğraf', 'portre', 'photography', 'travel photography'],
  authors: [{ name: 'Coşkun Dönge' }],
  creator: 'Coşkun Dönge',
  openGraph: {
    type: 'website',
    locale: 'tr_TR',
    alternateLocale: 'en_US',
    url: SITE_URL,
    siteName: SITE_NAME,
    title: 'Coşkun Dönge · Fotoğraf',
    description: SITE_DESCRIPTION,
    images: SHARE_IMAGES,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Coşkun Dönge · Fotoğraf',
    description: SITE_DESCRIPTION,
    images: SHARE_IMAGES,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  alternates: {
    canonical: SITE_URL,
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Arama motorları için: sitenin sahibi bir fotoğrafçı (mağaza kapalı olduğu için fiyat bilgisi yok).
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: 'Coşkun Dönge',
    jobTitle: 'Fotoğrafçı',
    url: SITE_URL,
    image: SITE_URL + '/portrait.webp',
    description: SITE_DESCRIPTION,
    sameAs: [
      'https://www.instagram.com/coskundonge',
    ],
  }

  return (
    <html lang="tr">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="bg-white text-neutral-900">
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  )
}
