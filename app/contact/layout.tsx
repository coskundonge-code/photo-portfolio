import { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Contact Coşkun Dönge about photographs, travel routes, image permissions, exhibitions and collaborations.',
  openGraph: {
    title: 'Contact | Coşkun Dönge Photography',
    description: 'Contact Coşkun Dönge about photographs, travel routes, image permissions, exhibitions and collaborations.',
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
