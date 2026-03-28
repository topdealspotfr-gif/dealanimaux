import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { Deal } from '@/types';
import { formatPrice, formatDiscount, timeUntilExpiry, generateMetaTitle, generateMetaDescription } from '@/lib/utils';
import { buildTrackedUrl } from '@/services/affiliate.service';
import StickyBanner, { DesktopStickyButton } from '@/components/StickyBanner';
import VoteButton from '@/components/VoteButton';

interface Props {
  params: { slug: string };
}

async function getDeal(slug: string): Promise<Deal | null> {
  try {
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
    const res = await fetch(`${siteUrl}/api/deals/${slug}`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const deal = await getDeal(params.slug);
  if (!deal) return { title: 'Deal introuvable' };

  const title = generateMetaTitle(deal);
  const description = generateMetaDescription(deal);

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: deal.imageUrl ? [{ url: deal.imageUrl, width: 800, height: 600, alt: deal.title }] : [],
      type: 'website',
    },
    twitter: { card: 'summary_large_image', title, description },
    alternates: {
      canonical: `${process.env.NEXT_PUBLIC_SITE_URL}/deals/${params.slug}`,
    },
  };
}

export default async function DealPage({ params }: Props) {
  const deal = await getDeal(params.slug);
  if (!deal) notFound();

  const trackedUrl = buildTrackedUrl(deal.id, deal.affiliateUrl);
  const discount = formatDiscount(deal.discountPercent, deal.discountAmount);
  const expiryText = deal.expiresAt
    ? timeUntilExpiry((deal.expiresAt as any).toDate?.() ?? new Date(deal.expiresAt as any))
    : null;

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: deal.title,
    description: deal.description,
    image: deal.imageUrl,
    offers: {
      '@type': 'Offer',
      price: deal.dealPrice,
      priceCurrency: 'EUR',
      availability: deal.status === 'active' ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url: trackedUrl,
    },
  };

  return (
    <>
      {/* JSON-LD */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      {/* Breadcrumb */}
      <nav className="text-sm text-gray-500 mb-6 flex items-center gap-2">
        <Link href="/" className="hover:text-orange-500">Accueil</Link>
        <span>›</span>
        <Link href={`/${deal.category}`} className="hover:text-orange-500 capitalize">
          {deal.category === 'chien' ? '🐕 Chiens' : deal.category === 'chat' ? '🐈 Chats' : '🐾 Tous'}
        </Link>
        <span>›</span>
        <span className="text-gray-900 line-clamp-1">{deal.title}</span>
      </nav>

      <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
        {/* Left: Image */}
        <div className="relative">
          <div className="aspect-square bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 relative">
            {deal.imageUrl ? (
              <Image
                src={deal.imageUrl}
                alt={deal.title}
                fill
                className="object-contain p-8"
                priority
                sizes="(max-width: 768px) 100vw, 50vw"
              />
            ) : (
              <div className="flex items-center justify-center h-full text-8xl">🐾</div>
            )}
            {discount && (
              <span className="absolute top-4 left-4 bg-red-500 text-white text-lg font-bold px-3 py-1 rounded-full">
                {discount}
              </span>
            )}
          </div>
        </div>

        {/* Right: Info */}
        <div className="flex flex-col">
          {/* Merchant + badges */}
          <div className="flex items-center gap-2 mb-3 flex-wrap">
            <span className="bg-gray-100 text-gray-700 text-sm font-medium px-3 py-1 rounded-full">
              {deal.merchant}
            </span>
            {deal.isVerified && (
              <span className="bg-green-100 text-green-700 text-sm font-medium px-3 py-1 rounded-full">
                ✓ Vérifié
              </span>
            )}
            {deal.isHot && (
              <span className="bg-orange-100 text-orange-700 text-sm font-medium px-3 py-1 rounded-full">
                🔥 Hot deal
              </span>
            )}
            {expiryText && expiryText !== 'Expiré' && (
              <span className="bg-yellow-100 text-yellow-700 text-sm font-medium px-3 py-1 rounded-full">
                ⏰ {expiryText}
              </span>
            )}
          </div>

          {/* Title */}
          <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 mb-4 leading-tight">
            {deal.title}
          </h1>

          {/* Price block */}
          <div className="flex items-baseline gap-3 mb-6">
            {deal.dealPrice && (
              <span className="text-4xl font-black text-orange-600">{formatPrice(deal.dealPrice)}</span>
            )}
            {deal.originalPrice && deal.originalPrice !== deal.dealPrice && (
              <span className="text-xl text-gray-400 line-through">{formatPrice(deal.originalPrice)}</span>
            )}
            {discount && (
              <span className="bg-red-500 text-white text-base font-bold px-2 py-0.5 rounded-lg">
                {discount}
              </span>
            )}
          </div>

          {/* Description */}
          {deal.description && (
            <p className="text-gray-600 leading-relaxed mb-6">{deal.description}</p>
          )}

          {/* Promo code */}
          {deal.promoCode && (
            <div className="bg-orange-50 border-2 border-dashed border-orange-300 rounded-xl p-4 mb-6">
              <p className="text-sm text-gray-600 mb-1">Code promo à utiliser :</p>
              <div className="flex items-center gap-3">
                <code className="flex-1 font-mono text-xl font-black text-orange-700 tracking-widest">
                  {deal.promoCode}
                </code>
                <CopyButton code={deal.promoCode} />
              </div>
              {deal.minPurchase && (
                <p className="text-xs text-gray-500 mt-2">
                  ⚠️ Valable dès {formatPrice(deal.minPurchase)} d'achat
                </p>
              )}
            </div>
          )}

          {/* Main CTA */}
          <a
            href={trackedUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="block text-center bg-orange-500 hover:bg-orange-600 active:scale-[0.98] text-white font-extrabold text-xl py-5 px-8 rounded-2xl transition-all shadow-lg hover:shadow-xl hover:shadow-orange-200 mb-4"
          >
            🐾 Voir l&apos;offre sur {deal.merchant} →
          </a>

          {/* Secondary actions */}
          <div className="flex items-center justify-between">
            <VoteButton dealId={deal.id} currentVotes={deal.votes} />
            <div className="flex items-center gap-3 text-sm text-gray-400">
              <span>👁 {deal.views} vues</span>
              <span>🖱 {deal.clicks} clics</span>
            </div>
          </div>

          {/* Disclaimer */}
          <p className="text-xs text-gray-400 mt-4 border-t border-gray-100 pt-4">
            🔗 Lien affilié — Nous recevons une commission sans coût supplémentaire pour vous.
          </p>
        </div>
      </div>

      {/* Sticky elements */}
      <StickyBanner deal={deal} />
      <DesktopStickyButton deal={deal} />
    </>
  );
}

// Client component for copy button (inline for simplicity)
function CopyButton({ code }: { code: string }) {
  return (
    <button
      onClick={async () => {
        await navigator.clipboard.writeText(code);
      }}
      className="bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold px-4 py-2 rounded-lg transition-colors"
    >
      📋 Copier
    </button>
  );
}
