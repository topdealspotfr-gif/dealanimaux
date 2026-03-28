'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Deal, DealCategory } from '@/types';
import DealCard from './DealCard';

interface DealFeedProps {
  initialDeals: Deal[];
  category?: DealCategory;
}

export default function DealFeed({ initialDeals, category = 'tous' }: DealFeedProps) {
  const [deals, setDeals] = useState<Deal[]>(initialDeals);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [lastId, setLastId] = useState<string | undefined>(
    initialDeals[initialDeals.length - 1]?.id
  );
  const loadMoreRef = useRef<HTMLDivElement>(null);

  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        ...(category !== 'tous' && { category }),
        ...(lastId && { lastId }),
        limit: '20',
      });
      const res = await fetch(`/api/deals?${params}`);
      const data = await res.json();

      if (data.items?.length) {
        setDeals((prev) => [...prev, ...data.items]);
        setLastId(data.lastId);
        setHasMore(data.hasMore);
      } else {
        setHasMore(false);
      }
    } catch {
      setHasMore(false);
    } finally {
      setLoading(false);
    }
  }, [loading, hasMore, lastId, category]);

  // Infinite scroll via IntersectionObserver
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadMore();
      },
      { threshold: 0.1, rootMargin: '200px' }
    );
    const el = loadMoreRef.current;
    if (el) observer.observe(el);
    return () => { if (el) observer.unobserve(el); };
  }, [loadMore]);

  if (!deals.length && !loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-400">
        <span className="text-6xl mb-4">🐾</span>
        <p className="text-lg font-medium">Aucun deal pour le moment</p>
        <p className="text-sm mt-1">Revenez bientôt !</p>
      </div>
    );
  }

  return (
    <div>
      {/* Deal grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {deals.map((deal) => (
          <DealCard key={deal.id} deal={deal} />
        ))}
      </div>

      {/* Infinite scroll trigger */}
      <div ref={loadMoreRef} className="mt-8 flex justify-center">
        {loading && (
          <div className="flex items-center gap-2 text-orange-500">
            <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            <span className="text-sm font-medium">Chargement...</span>
          </div>
        )}
        {!hasMore && deals.length > 0 && (
          <p className="text-sm text-gray-400">Vous avez tout vu ! 🐾</p>
        )}
      </div>
    </div>
  );
}
