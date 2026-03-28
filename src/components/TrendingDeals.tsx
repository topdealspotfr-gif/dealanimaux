import Link from 'next/link';
import Image from 'next/image';
import { Deal } from '@/types';
import { formatPrice, formatDiscount } from '@/lib/utils';
import { buildTrackedUrl } from '@/services/affiliate.service';

interface TrendingDealsProps {
  deals: Deal[];
}

export default function TrendingDeals({ deals }: TrendingDealsProps) {
  if (!deals.length) return null;

  return (
    <section className="mb-8">
      <div className="flex items-center gap-2 mb-4">
        <h2 className="text-xl font-bold text-gray-900">🔥 Trending</h2>
        <span className="text-sm text-gray-500">Les plus populaires en ce moment</span>
      </div>

      <div className="flex gap-4 overflow-x-auto scrollbar-hide pb-2">
        {deals.map((deal, idx) => {
          const trackedUrl = buildTrackedUrl(deal.id, deal.affiliateUrl);
          const discount = formatDiscount(deal.discountPercent, deal.discountAmount);

          return (
            <Link
              key={deal.id}
              href={`/deals/${deal.slug}`}
              className="group flex-none w-48 bg-white rounded-2xl shadow-sm hover:shadow-md border border-gray-100 overflow-hidden transition-all"
            >
              {/* Rank badge */}
              <div className="relative aspect-square bg-gray-50">
                <span className="absolute top-2 left-2 z-10 w-6 h-6 bg-orange-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
                  {idx + 1}
                </span>
                {discount && (
                  <span className="absolute top-2 right-2 z-10 bg-red-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full">
                    {discount}
                  </span>
                )}
                {deal.imageUrl ? (
                  <Image
                    src={deal.imageUrl}
                    alt={deal.title}
                    fill
                    className="object-contain p-3 group-hover:scale-105 transition-transform duration-300"
                    sizes="192px"
                  />
                ) : (
                  <div className="flex items-center justify-center h-full text-4xl">🐾</div>
                )}
              </div>
              <div className="p-3">
                <p className="text-xs font-medium text-gray-900 line-clamp-2 mb-1">{deal.title}</p>
                {deal.dealPrice && (
                  <p className="text-sm font-bold text-orange-600">{formatPrice(deal.dealPrice)}</p>
                )}
                <div className="flex items-center gap-1 mt-1 text-xs text-gray-400">
                  <span>🔥 {deal.votes}</span>
                  <span>•</span>
                  <span>🖱 {deal.clicks}</span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
