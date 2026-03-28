import slugify from 'slugify';
import { createHash } from 'crypto';

// ─── Slug ─────────────────────────────────────────────────────────────────────

export function generateSlug(title: string, id?: string): string {
  const base = slugify(title, {
    lower: true,
    strict: true,
    locale: 'fr',
    trim: true,
  });
  return id ? `${base}-${id.slice(0, 6)}` : base;
}

// ─── Hash (deduplication) ─────────────────────────────────────────────────────

export function hashContent(content: string): string {
  return createHash('sha1').update(content).digest('hex');
}

// ─── Affiliate URL builder ────────────────────────────────────────────────────

export function buildAmazonUrl(asin: string, tag: string): string {
  return `https://www.amazon.fr/dp/${asin}?tag=${tag}`;
}

export function buildAwinUrl(originalUrl: string, publisherId: string, advertiserId: string): string {
  return `https://www.awin1.com/cread.php?awinmid=${advertiserId}&awinaffid=${publisherId}&ued=${encodeURIComponent(originalUrl)}`;
}

export function addAffiliateTag(url: string, tag: string): string {
  try {
    const u = new URL(url);
    if (u.hostname.includes('amazon')) {
      u.searchParams.set('tag', tag);
      return u.toString();
    }
    return url;
  } catch {
    return url;
  }
}

// ─── Price formatting ─────────────────────────────────────────────────────────

export function formatPrice(price: number): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
  }).format(price);
}

export function formatDiscount(percent?: number, amount?: number): string {
  if (percent) return `-${percent}%`;
  if (amount) return `-${formatPrice(amount)}`;
  return '';
}

// ─── Date helpers ─────────────────────────────────────────────────────────────

export function isExpired(expiresAt: Date | null | undefined): boolean {
  if (!expiresAt) return false;
  return new Date() > expiresAt;
}

export function timeUntilExpiry(expiresAt: Date): string {
  const diff = expiresAt.getTime() - Date.now();
  if (diff < 0) return 'Expiré';
  const hours = Math.floor(diff / (1000 * 60 * 60));
  if (hours < 24) return `${hours}h restantes`;
  const days = Math.floor(hours / 24);
  return `${days}j restants`;
}

// ─── Truncate ─────────────────────────────────────────────────────────────────

export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trimEnd() + '...';
}

// ─── SEO ─────────────────────────────────────────────────────────────────────

export function generateMetaTitle(deal: { title: string; discountPercent?: number; merchant: string }): string {
  const discount = deal.discountPercent ? ` -${deal.discountPercent}%` : '';
  return `${deal.title}${discount} | ${deal.merchant} | DealAnimaux`;
}

export function generateMetaDescription(deal: {
  title: string;
  description?: string;
  promoCode?: string;
  discountPercent?: number;
}): string {
  const parts: string[] = [];
  if (deal.discountPercent) parts.push(`${deal.discountPercent}% de réduction`);
  if (deal.promoCode) parts.push(`Code promo: ${deal.promoCode}`);
  if (deal.description) parts.push(truncate(deal.description, 100));
  return parts.join(' • ') || deal.title;
}

// ─── Viral social content ─────────────────────────────────────────────────────

export function generateViralTitle(deal: {
  title: string;
  discountPercent?: number;
  promoCode?: string;
  merchant: string;
}): string {
  const emojis = ['🐾', '🐕', '🐈', '🦴', '🐱', '🐶'];
  const emoji = emojis[Math.floor(Math.random() * emojis.length)];

  if (deal.discountPercent && deal.discountPercent >= 50) {
    return `${emoji} INCROYABLE ! -${deal.discountPercent}% sur ${deal.title} chez ${deal.merchant} !`;
  }
  if (deal.promoCode) {
    return `${emoji} Code promo ${deal.merchant} : ${deal.promoCode} sur ${deal.title}`;
  }
  return `${emoji} Bon plan ${deal.merchant} : ${deal.title}`;
}

export function generateHashtags(category: string, merchant: string): string[] {
  const base = [
    '#dealanimaux',
    '#bonplan',
    '#promo',
    '#animaux',
    '#petlovers',
    '#soldes',
  ];

  const categoryTags: Record<string, string[]> = {
    chien: ['#chien', '#dog', '#doglovers', '#chienfrance'],
    chat: ['#chat', '#cat', '#catlovers', '#chatfrance'],
    nac: ['#nac', '#lapin', '#rongeur'],
    tous: ['#animaux', '#petcare'],
  };

  const merchantTag = `#${merchant.toLowerCase().replace(/[^a-z0-9]/g, '')}`;

  return [...base, ...(categoryTags[category] || []), merchantTag].slice(0, 15);
}
