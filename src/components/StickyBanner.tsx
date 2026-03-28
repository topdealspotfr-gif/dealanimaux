'use client';

import { useState, useEffect } from 'react';
import { Deal } from '@/types';
import { formatPrice, formatDiscount } from '@/lib/utils';
import { buildTrackedUrl } from '@/services/affiliate.service';

interface StickyBannerProps {
  deal: Deal;
}

export default function StickyBanner({ deal }: StickyBannerProps) {
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const trackedUrl = buildTrackedUrl(deal.id, deal.affiliateUrl);
  const discount = formatDiscount(deal.discountPercent, deal.discountAmount);

  useEffect(() => {
    const handleScroll = () => {
      setVisible(window.scrollY > 400);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  if (!visible || dismissed) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 p-3 bg-white border-t border-gray-200 shadow-xl md:hidden">
      <div className="flex items-center gap-3">
        {/* Info */}
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-gray-900 truncate">{deal.title}</p>
          <div className="flex items-center gap-2 mt-0.5">
            {deal.dealPrice && (
              <span className="text-base font-bold text-orange-600">{formatPrice(deal.dealPrice)}</span>
            )}
            {discount && (
              <span className="bg-red-100 text-red-600 text-xs font-bold px-1.5 py-0.5 rounded-full">
                {discount}
              </span>
            )}
          </div>
        </div>

        {/* CTA */}
        <a
          href={trackedUrl}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="shrink-0 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white font-bold text-sm py-3 px-5 rounded-xl transition-all shadow"
        >
          Voir l&apos;offre 🐾
        </a>

        {/* Dismiss */}
        <button
          onClick={() => setDismissed(true)}
          className="text-gray-400 hover:text-gray-600 p-1"
          aria-label="Fermer"
        >
          ✕
        </button>
      </div>
    </div>
  );
}

// Desktop floating CTA
export function DesktopStickyButton({ deal }: StickyBannerProps) {
  const [visible, setVisible] = useState(false);
  const trackedUrl = buildTrackedUrl(deal.id, deal.affiliateUrl);

  useEffect(() => {
    const handleScroll = () => setVisible(window.scrollY > 600);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  if (!visible) return null;

  return (
    <div className="hidden md:block fixed bottom-8 right-8 z-50">
      <a
        href={trackedUrl}
        target="_blank"
        rel="noopener noreferrer sponsored"
        className="flex items-center gap-2 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white font-bold py-4 px-6 rounded-2xl shadow-2xl transition-all hover:shadow-orange-200"
      >
        <span className="text-xl">🐾</span>
        <div>
          <div className="text-xs opacity-80">Deal exclusif</div>
          <div>Voir l&apos;offre →</div>
        </div>
      </a>
    </div>
  );
}
