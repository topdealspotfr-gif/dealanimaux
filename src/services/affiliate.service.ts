import { AffiliateLink, AffiliateNetwork } from '@/types';

const AMAZON_TAG = process.env.AMAZON_ASSOCIATE_TAG || 'dealanimaux-21';
const AWIN_PUBLISHER_ID = process.env.AWIN_PUBLISHER_ID || '';

// ─── Merchant → Network mapping ────────────────────────────────────────────────

const MERCHANT_NETWORKS: Record<string, { network: AffiliateNetwork; advertiserId?: string }> = {
  amazon: { network: 'amazon' },
  animalis: { network: 'awin', advertiserId: '15088' },
  auberdog: { network: 'awin', advertiserId: '21512' },
  bitiba: { network: 'awin', advertiserId: '14503' },
  zooplus: { network: 'awin', advertiserId: '5649' },
  medor: { network: 'manual' },
};

// ─── URL builders ─────────────────────────────────────────────────────────────

function buildAmazonAffiliateUrl(originalUrl: string): string {
  try {
    const url = new URL(originalUrl);
    // Handle ASIN extraction
    const asinMatch = url.pathname.match(/\/dp\/([A-Z0-9]{10})/);
    if (asinMatch) {
      url.searchParams.set('tag', AMAZON_TAG);
      // Clean unnecessary params
      ['ref', 'ref_', 'psc', 'th'].forEach((p) => url.searchParams.delete(p));
      return url.toString();
    }
    url.searchParams.set('tag', AMAZON_TAG);
    return url.toString();
  } catch {
    return originalUrl;
  }
}

function buildAwinAffiliateUrl(originalUrl: string, advertiserId: string): string {
  if (!AWIN_PUBLISHER_ID) return originalUrl;
  return `https://www.awin1.com/cread.php?awinmid=${advertiserId}&awinaffid=${AWIN_PUBLISHER_ID}&ued=${encodeURIComponent(originalUrl)}`;
}

// ─── Main function ────────────────────────────────────────────────────────────

export function buildAffiliateLink(originalUrl: string, merchantName: string): AffiliateLink {
  const merchantKey = merchantName.toLowerCase().replace(/[^a-z0-9]/g, '');
  const config = MERCHANT_NETWORKS[merchantKey];

  if (!config) {
    return {
      originalUrl,
      affiliateUrl: originalUrl,
      network: 'manual',
      merchant: merchantName,
    };
  }

  let affiliateUrl = originalUrl;

  if (config.network === 'amazon') {
    affiliateUrl = buildAmazonAffiliateUrl(originalUrl);
  } else if (config.network === 'awin' && config.advertiserId) {
    affiliateUrl = buildAwinAffiliateUrl(originalUrl, config.advertiserId);
  }

  return {
    originalUrl,
    affiliateUrl,
    network: config.network,
    merchant: merchantName,
  };
}

export function isAmazonUrl(url: string): boolean {
  try {
    const hostname = new URL(url).hostname;
    return hostname.includes('amazon.') || hostname.includes('amzn.');
  } catch {
    return false;
  }
}

export function extractAsinFromUrl(url: string): string | null {
  const match = url.match(/\/dp\/([A-Z0-9]{10})/);
  return match ? match[1] : null;
}

// ─── Click tracking URL ───────────────────────────────────────────────────────

export function buildTrackedUrl(dealId: string, affiliateUrl: string): string {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || '';
  return `${siteUrl}/api/clicks?deal=${dealId}&redirect=${encodeURIComponent(affiliateUrl)}`;
}
