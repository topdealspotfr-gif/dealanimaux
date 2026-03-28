'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Deal } from '@/types';
import { formatPrice, formatDiscount, timeUntilExpiry } from '@/lib/utils';
import { buildTrackedUrl } from '@/services/affiliate.service';
import VoteButton from './VoteButton';
import clsx from 'clsx';

interface DealCardProps {
  deal: Deal;
  compact?: boolean;
}

export default function DealCard({ deal, compact = false }: DealCardProps) {
  const [copied, setCopied] = useState(false);

  const trackedUrl = buildTrackedUrl(deal.id, deal.affiliateUrl);
  const discount = formatDiscount(deal.discountPercent, deal.discountAmount);
  const expiryText =
    deal.expiresAt
      ? timeUntilExpiry((deal.expiresAt as any).toDate ? (deal.expiresAt as any).toDate() : new Date(deal.expiresAt as any))
      : null;

  async function copyPromoCode() {
    if (!deal.promoCode) return;
    await navigator.clipboard.writeText(deal.promoCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <article
      className={clsx(
        'group relative bg-white rounded-2xl shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden border border-gray-100 flex flex-col',
        deal.isHot && 'ring-2 ring-orange-400',
        compact ? 'h-auto' : 'h-full'
      )}
    >
      {/* Badges */}
      <div className="absolute top-3 left-3 z-10 flex gap-1.5 flex-wrap">
        {deal.isHot && (
          <span className="bg-orange-500 text-white text-xs font-bold px-2 py-0.5 rounded-full animate-pulse-slow">
            🔥 HOT
          </span>
        )}
        {deal.isFeatured && (
          <span className="bg-purple-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">
            ⭐ Sélection
          </span>
        )}
        {deal.isVerified && (
          <span className="bg-green-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
            ✓ Vérifié
          </span>
        )}
        {discount && (
          <span className="bg-red-500 text-white text-sm font-bold px-2.5 py-0.5 rounded-full">
            {discount}
          </span>
        )}
      </div>

      {/* Image */}
      <Link href={`/deals/${deal.slug}`} className="block relative aspect-[4/3] bg-gray-50 overflow-hidden">
        {deal.imageUrl ? (
          <Image
            src={deal.imageUrl}
            alt={deal.title}
            fill
            className="object-contain p-4 group-hover:scale-105 transition-transform duration-300"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          />
        ) : (
          <div className="flex items-center justify-center h-full text-6xl">🐾</div>
        )}
      </Link>

      {/* Content */}
      <div className="flex flex-col flex-1 p-4">
        {/* Merchant */}
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs text-gray-500 font-medium uppercase tracking-wide">{deal.merchant}</span>
          {expiryText && (
            <span
              className={clsx(
                'text-xs px-1.5 py-0.5 rounded-full ml-auto',
                expiryText === 'Expiré'
                  ? 'bg-gray-100 text-gray-500'
                  : 'bg-orange-50 text-orange-600 font-medium'
              )}
            >
              ⏰ {expiryText}
            </span>
          )}
        </div>

        {/* Title */}
        <Link href={`/deals/${deal.slug}`}>
          <h3 className="font-semibold text-gray-900 text-sm leading-snug mb-3 line-clamp-2 hover:text-orange-600 transition-colors">
            {deal.title}
          </h3>
        </Link>

        {/* Price block */}
        <div className="flex items-baseline gap-2 mb-3">
          {deal.dealPrice && (
            <span className="text-xl font-bold text-orange-600">{formatPrice(deal.dealPrice)}</span>
          )}
          {deal.originalPrice && deal.originalPrice !== deal.dealPrice && (
            <span className="text-sm text-gray-400 line-through">{formatPrice(deal.originalPrice)}</span>
          )}
        </div>

        {/* Promo code */}
        {deal.promoCode && (
          <button
            onClick={copyPromoCode}
            className="flex items-center gap-2 bg-orange-50 border border-orange-200 rounded-lg px-3 py-2 mb-3 hover:bg-orange-100 transition-colors w-full text-left"
          >
            <span className="text-xs text-gray-500">Code :</span>
            <span className="font-mono font-bold text-orange-700 text-sm flex-1">{deal.promoCode}</span>
            <span className="text-xs text-orange-500">{copied ? '✓ Copié!' : '📋 Copier'}</span>
          </button>
        )}

        {/* Spacer */}
        <div className="flex-1" />

        {/* Bottom row: votes + CTA */}
        <div className="flex items-center gap-2 mt-2">
          <VoteButton dealId={deal.id} currentVotes={deal.votes} />

          <a
            href={trackedUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="flex-1 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white font-bold text-sm py-2.5 px-4 rounded-xl transition-all text-center shadow-sm hover:shadow-md"
            onClick={() => {}}
          >
            Voir l&apos;offre 🐾
          </a>
        </div>

        {/* Stats */}
        <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
          <span>👁 {deal.views}</span>
          <span>🖱 {deal.clicks} clics</span>
        </div>
      </div>
    </article>
  );
}
