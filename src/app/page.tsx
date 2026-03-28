import { Metadata } from 'next';
import DealFeed from '@/components/DealFeed';
import TrendingDeals from '@/components/TrendingDeals';
import { Deal } from '@/types';

export const metadata: Metadata = {
  title: 'DealAnimaux 🐾 - Bons plans chiens et chats',
  description:
    'Tous les bons plans, codes promo et réductions pour vos animaux. Mis à jour quotidiennement.',
};

// Server-side data fetch (SSR/ISR)
async function getInitialDeals(): Promise<Deal[]> {
  try {
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
    const res = await fetch(`${siteUrl}/api/deals?limit=20`, {
      next: { revalidate: 300 }, // revalidate every 5 min
    });
    if (!res.ok) return [];
    const data = await res.json();
    return data.items ?? [];
  } catch {
    return [];
  }
}

async function getTrendingDeals(): Promise<Deal[]> {
  try {
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
    const res = await fetch(`${siteUrl}/api/deals?trending=true&limit=10`, {
      next: { revalidate: 600 },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return data.items ?? [];
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const [initialDeals, trendingDeals] = await Promise.all([
    getInitialDeals(),
    getTrendingDeals(),
  ]);

  return (
    <>
      {/* Hero */}
      <section className="mb-8 text-center py-6">
        <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-2">
          🐾 Les meilleurs bons plans pour vos <span className="text-orange-500">animaux</span>
        </h1>
        <p className="text-gray-500 text-lg">
          Codes promo · Réductions · Offres exclusives pour chiens et chats
        </p>
        <div className="flex flex-wrap justify-center gap-2 mt-4">
          {['🐕 Chiens', '🐈 Chats', '🦴 Alimentation', '🛁 Accessoires', '🏥 Santé'].map((tag) => (
            <span
              key={tag}
              className="bg-orange-50 text-orange-700 text-sm font-medium px-3 py-1 rounded-full border border-orange-100"
            >
              {tag}
            </span>
          ))}
        </div>
      </section>

      {/* Trending strip */}
      <TrendingDeals deals={trendingDeals} />

      {/* Main feed */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-gray-900">✨ Derniers deals</h2>
          <span className="text-sm text-gray-500">Mis à jour en continu</span>
        </div>
        <DealFeed initialDeals={initialDeals} category="tous" />
      </section>
    </>
  );
}
