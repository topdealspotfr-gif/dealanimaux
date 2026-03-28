/**
 * scraping.service.ts
 *
 * Client-side service for triggering scraping jobs via API routes
 * and reading scraped deals from Firestore.
 *
 * Actual scraping happens in:
 * - Python scripts (scraper/)
 * - Firebase Functions (functions/src/scraping.ts)
 */

import { collection, getDocs, query, where, limit, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { ScrapedDeal } from '@/types';

const SCRAPED_DEALS = 'scrapedDeals';

export const SCRAPER_SITES = [
  { id: 'animalis', name: 'Animalis', url: 'https://www.animalis.com/promotions', category: 'tous' },
  { id: 'auberdog', name: 'Auberdog', url: 'https://www.auberdog.com/bons-plans', category: 'chien' },
  { id: 'bitiba', name: 'Bitiba', url: 'https://www.bitiba.fr/shop/deals', category: 'tous' },
  { id: 'mareduc', name: 'Ma-Reduc', url: 'https://www.ma-reduc.com/reductions-pour-Pourchienetchat.php', category: 'tous' },
  { id: 'reducfr', name: 'Reduc.fr', url: 'https://www.reduc.fr/bons-de-reduction/animaux', category: 'tous' },
  { id: 'anipromo', name: 'Anipromo', url: 'https://www.anipromo.fr', category: 'tous' },
  { id: 'groupon', name: 'Groupon', url: 'https://www.groupon.fr/browse/animaux', category: 'tous' },
  { id: 'veepee', name: 'Veepee', url: 'https://www.veepee.fr/e/animaux', category: 'tous' },
] as const;

// ─── Read scraped deals ───────────────────────────────────────────────────────

export async function getScrapedDeals(options: {
  pending?: boolean;
  site?: string;
  limitCount?: number;
}): Promise<ScrapedDeal[]> {
  const constraints = [];

  if (options.pending) {
    constraints.push(where('importedAsDealId', '==', null));
  }
  if (options.site) {
    constraints.push(where('siteName', '==', options.site));
  }

  constraints.push(orderBy('scrapedAt', 'desc'));
  constraints.push(limit(options.limitCount ?? 50));

  const q = query(collection(db, SCRAPED_DEALS), ...constraints);
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as ScrapedDeal));
}

// ─── Trigger scraping via API ─────────────────────────────────────────────────

export async function triggerScraping(secret: string): Promise<{ triggered: boolean; message: string }> {
  try {
    const res = await fetch('/api/scrape', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Api-Key': secret,
      },
    });
    const data = await res.json();
    return { triggered: res.ok, message: data.message || '' };
  } catch (err) {
    return { triggered: false, message: String(err) };
  }
}
