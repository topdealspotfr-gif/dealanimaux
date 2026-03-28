import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  DocumentSnapshot,
  Timestamp,
  increment,
  serverTimestamp,
  QueryConstraint,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Deal, DealCategory, DealCreate, PaginatedResponse, ScrapedDeal } from '@/types';
import { generateSlug, hashContent } from '@/lib/utils';

const DEALS_COLLECTION = 'deals';
const SCRAPED_DEALS_COLLECTION = 'scrapedDeals';
const PAGE_SIZE = 20;

// ─── Read ─────────────────────────────────────────────────────────────────────

export async function getDeals(options: {
  category?: DealCategory;
  isHot?: boolean;
  isFeatured?: boolean;
  lastDoc?: DocumentSnapshot;
  pageSize?: number;
}): Promise<PaginatedResponse<Deal>> {
  const constraints: QueryConstraint[] = [
    where('status', '==', 'active'),
    orderBy('createdAt', 'desc'),
  ];

  if (options.category && options.category !== 'tous') {
    constraints.unshift(where('category', '==', options.category));
  }
  if (options.isHot) {
    constraints.unshift(where('isHot', '==', true));
  }
  if (options.isFeatured) {
    constraints.unshift(where('isFeatured', '==', true));
  }
  if (options.lastDoc) {
    constraints.push(startAfter(options.lastDoc));
  }

  const size = options.pageSize ?? PAGE_SIZE;
  constraints.push(limit(size + 1));

  const q = query(collection(db, DEALS_COLLECTION), ...constraints);
  const snapshot = await getDocs(q);
  const docs = snapshot.docs;

  const hasMore = docs.length > size;
  const items = docs.slice(0, size).map((d) => ({ id: d.id, ...d.data() } as Deal));

  return {
    items,
    total: items.length,
    hasMore,
    lastId: items[items.length - 1]?.id,
  };
}

export async function getTrendingDeals(limitCount = 10): Promise<Deal[]> {
  const q = query(
    collection(db, DEALS_COLLECTION),
    where('status', '==', 'active'),
    orderBy('votes', 'desc'),
    orderBy('clicks', 'desc'),
    limit(limitCount)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Deal));
}

export async function getDealBySlug(slug: string): Promise<Deal | null> {
  const q = query(
    collection(db, DEALS_COLLECTION),
    where('slug', '==', slug),
    limit(1)
  );
  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;
  const d = snapshot.docs[0];
  return { id: d.id, ...d.data() } as Deal;
}

export async function getDealById(id: string): Promise<Deal | null> {
  const ref = doc(db, DEALS_COLLECTION, id);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) return null;
  return { id: snapshot.id, ...snapshot.data() } as Deal;
}

// ─── Write ────────────────────────────────────────────────────────────────────

export async function createDeal(data: DealCreate): Promise<string> {
  const slug = generateSlug(data.title);
  const ref = await addDoc(collection(db, DEALS_COLLECTION), {
    ...data,
    slug,
    votes: 0,
    clicks: 0,
    views: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  // Update slug with ID suffix to ensure uniqueness
  await updateDoc(ref, { slug: generateSlug(data.title, ref.id) });
  return ref.id;
}

export async function updateDeal(id: string, data: Partial<Deal>): Promise<void> {
  const ref = doc(db, DEALS_COLLECTION, id);
  await updateDoc(ref, { ...data, updatedAt: serverTimestamp() });
}

// ─── Interactions ─────────────────────────────────────────────────────────────

export async function incrementClick(dealId: string): Promise<void> {
  const ref = doc(db, DEALS_COLLECTION, dealId);
  await updateDoc(ref, { clicks: increment(1) });
}

export async function incrementView(dealId: string): Promise<void> {
  const ref = doc(db, DEALS_COLLECTION, dealId);
  await updateDoc(ref, { views: increment(1) });
}

export async function voteOnDeal(dealId: string, value: 1 | -1): Promise<void> {
  const ref = doc(db, DEALS_COLLECTION, dealId);
  await updateDoc(ref, { votes: increment(value) });
}

// ─── Scraped Deals ────────────────────────────────────────────────────────────

export async function saveScrapedDeal(deal: Omit<ScrapedDeal, 'id'>): Promise<string | null> {
  // Deduplication: check if raw hash already exists
  const q = query(
    collection(db, SCRAPED_DEALS_COLLECTION),
    where('rawHash', '==', deal.rawHash),
    limit(1)
  );
  const existing = await getDocs(q);
  if (!existing.empty) return null; // duplicate

  const ref = await addDoc(collection(db, SCRAPED_DEALS_COLLECTION), {
    ...deal,
    scrapedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getPendingScrapedDeals(): Promise<ScrapedDeal[]> {
  const q = query(
    collection(db, SCRAPED_DEALS_COLLECTION),
    where('importedAsDealId', '==', null),
    orderBy('scrapedAt', 'desc'),
    limit(50)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as ScrapedDeal));
}

export async function promoteScrapeToLiveDeal(scrapedDealId: string, scraped: ScrapedDeal): Promise<string> {
  const dealData: DealCreate = {
    title: scraped.title,
    slug: generateSlug(scraped.title),
    imageUrl: scraped.imageUrl || '',
    affiliateUrl: scraped.url,
    merchant: scraped.siteName,
    category: scraped.category,
    tags: [scraped.category, scraped.siteName.toLowerCase()],
    source: 'scraper',
    status: 'active',
    isVerified: scraped.isVerified,
    isHot: (scraped.discountPercent ?? 0) >= 30,
    isFeatured: false,
    promoCode: scraped.promoCode,
    discountPercent: scraped.discountPercent,
    discountAmount: scraped.discountAmount,
    dealPrice: scraped.price,
    minPurchase: scraped.minPurchase,
    expiresAt: scraped.expiresAt
      ? Timestamp.fromDate(new Date(scraped.expiresAt))
      : null,
  };

  const dealId = await createDeal(dealData);

  // Mark scraped deal as imported
  const ref = doc(db, SCRAPED_DEALS_COLLECTION, scrapedDealId);
  await updateDoc(ref, { importedAsDealId: dealId });

  return dealId;
}
