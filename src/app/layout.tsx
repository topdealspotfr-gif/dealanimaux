import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import Header from '@/components/Header';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: {
    default: 'DealAnimaux 🐾 - Bons plans chiens et chats',
    template: '%s | DealAnimaux',
  },
  description:
    'Les meilleures promotions, codes promo et bons plans pour vos animaux de compagnie. Chiens, chats, accessoires, nourriture à prix réduit.',
  keywords: [
    'bon plan animaux',
    'code promo chien',
    'code promo chat',
    'promotion animalerie',
    'dealanimaux',
    'réduction animaux',
    'animalis promo',
    'zooplus code promo',
  ],
  authors: [{ name: 'DealAnimaux' }],
  creator: 'DealAnimaux',
  openGraph: {
    type: 'website',
    locale: 'fr_FR',
    url: process.env.NEXT_PUBLIC_SITE_URL,
    siteName: 'DealAnimaux',
    title: 'DealAnimaux 🐾 - Bons plans chiens et chats',
    description: 'Les meilleures promotions pour vos animaux de compagnie',
    images: [
      {
        url: `${process.env.NEXT_PUBLIC_SITE_URL}/og-default.jpg`,
        width: 1200,
        height: 630,
        alt: 'DealAnimaux',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DealAnimaux 🐾 - Bons plans chiens et chats',
    description: 'Les meilleures promotions pour vos animaux de compagnie',
    images: [`${process.env.NEXT_PUBLIC_SITE_URL}/og-default.jpg`],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
  alternates: {
    canonical: process.env.NEXT_PUBLIC_SITE_URL,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <link rel="icon" href="/favicon.ico" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className={inter.className}>
        <Header />
        <main className="max-w-6xl mx-auto px-4 py-6">{children}</main>
        <footer className="border-t border-gray-200 mt-16 py-8 text-center text-sm text-gray-500">
          <p>
            🐾 <strong>DealAnimaux</strong> — Les meilleurs bons plans pour chiens et chats
          </p>
          <p className="mt-1">
            <a href="/mentions-legales" className="hover:text-orange-500">Mentions légales</a>
            {' · '}
            <a href="/contact" className="hover:text-orange-500">Contact</a>
            {' · '}
            <a href="/sitemap.xml" className="hover:text-orange-500">Sitemap</a>
          </p>
          <p className="mt-2 text-xs text-gray-400">
            Ce site contient des liens affiliés. En cliquant, vous nous aidez à financer ce service gratuitement.
          </p>
        </footer>
      </body>
    </html>
  );
}
