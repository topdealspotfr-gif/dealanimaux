import { Timestamp } from 'firebase/firestore';

// ─── Deal ─────────────────────────────────────────────────────────────────────

export type DealCategory = 'chien' | 'chat' | 'nac' | 'tous';
export type DealSource = 'manual' | 'rss' | 'scraper' | 'amazon';
export type DealStatus = 'active' | 'expired' | 'pending' | 'rejected';

export interface Deal {
  id: string;
  title: string;
  slug: string;
  description?: string;
  imageUrl: string;
  originalPrice?: number;
  dealPrice?: number;
  discountPercent?: number;
  discountAmount?: number;
  promoCode?: string;
  minPurchase?: number;
  affiliateUrl: string;
  merchant: string;
  merchantLogo?: string;
  category: DealCategory;
  tags: string[];
  source: DealSource;
  status: DealStatus;
  expiresAt?: Timestamp | null;
  isVerified: boolean;
  isHot: boolean;
  isFeatured: boolean;
  votes: number;
  clicks: number;
  views: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  // SEO
  metaTitle?: string;
  metaDescription?: string;
  ogImage?: string;
}

export interface DealCreate
  extends Omit<Deal, 'id' | 'createdAt' | 'updatedAt' | 'votes' | 'clicks' | 'views'> {}

// ─── Scraped Deal ──────────────────────────────────────────────────────────────

export interface ScrapedDeal {
  id?: string;
  siteName: string;
  title: string;
  promoCode?: string;
  discountPercent?: number;
  discountAmount?: number;
  price?: number;
  minPurchase?: number;
  expiresAt?: string | null;
  isVerified: boolean;
  url: string;
  imageUrl?: string;
  category: DealCategory;
  rawHash: string; // SHA1 for deduplication
  scrapedAt: Timestamp;
  importedAsDealId?: string | null;
}

// ─── Vote ─────────────────────────────────────────────────────────────────────

export interface Vote {
  id: string;
  dealId: string;
  userId: string;
  value: 1 | -1;
  createdAt: Timestamp;
}

// ─── Click ────────────────────────────────────────────────────────────────────

export interface Click {
  id: string;
  dealId: string;
  userId?: string;
  ip?: string;
  userAgent?: string;
  referrer?: string;
  createdAt: Timestamp;
}

// ─── RSS Feed ─────────────────────────────────────────────────────────────────

export interface RssFeed {
  id: string;
  name: string;
  url: string;
  isActive: boolean;
  lastFetchedAt?: Timestamp;
  itemsImported: number;
  createdAt: Timestamp;
}

// ─── User ─────────────────────────────────────────────────────────────────────

export type UserRole = 'admin' | 'moderator' | 'user';

export interface AppUser {
  id: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  role: UserRole;
  votedDeals: string[];
  savedDeals: string[];
  createdAt: Timestamp;
}

// ─── Social Post ──────────────────────────────────────────────────────────────

export type SocialNetwork = 'tiktok' | 'instagram' | 'pinterest' | 'facebook' | 'twitter';

export interface SocialPost {
  id: string;
  dealId: string;
  network: SocialNetwork;
  title: string;
  description: string;
  hashtags: string[];
  imageUrl: string;
  link: string;
  status: 'pending' | 'posted' | 'failed';
  postedAt?: Timestamp;
  createdAt: Timestamp;
}

// ─── API Response ─────────────────────────────────────────────────────────────

export interface ApiResponse<T> {
  data?: T;
  error?: string;
  success: boolean;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  hasMore: boolean;
  lastId?: string;
}

// ─── Affiliate ────────────────────────────────────────────────────────────────

export type AffiliateNetwork = 'amazon' | 'awin' | 'manual';

export interface AffiliateLink {
  originalUrl: string;
  affiliateUrl: string;
  network: AffiliateNetwork;
  merchant: string;
}
