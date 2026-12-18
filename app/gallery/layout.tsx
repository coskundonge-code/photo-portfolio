import { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Galeri',
  description: 'Photography portfolio by Coşkun Dönge. Explore collections across portrait, landscape, street, and documentary photography.',
  openGraph: {
    title: 'Galeri | Coşkun Dönge Photography',
    description: 'Photography portfolio by Coşkun Dönge. Explore collections across portrait, landscape, street, and documentary photography.',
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
