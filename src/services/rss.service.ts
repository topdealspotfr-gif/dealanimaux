import Parser from 'rss-parser';
import { hashContent, generateSlug, addAffiliateTag } from '@/lib/utils';
import { DealCreate } from '@/types';

const parser = new Parser({
  customFields: {
    item: ['price', 'discount', 'merchant'],
  },
});

// ─── CamelCamelCamel RSS ──────────────────────────────────────────────────────

const RSS_FEEDS = [
  {
    name: 'CamelCamelCamel Animalerie',
    url: 'https://fr.camelcamelcamel.com/top_drops/feed?bn=animalerie&d=10&i=1&s=relative&t=relative&',
    category: 'tous' as const,
  },
];

interface RssItem {
  title: string;
  link: string;
  pubDate?: string;
  content?: string;
  contentSnippet?: string;
  guid?: string;
  isoDate?: string;
  enclosure?: { url: string };
}

export interface ParsedRssDeal {
  hash: string;
  dealData: DealCreate;
}

export async function fetchRssFeed(feedUrl: string): Promise<RssItem[]> {
  try {
    const feed = await parser.parseURL(feedUrl);
    return feed.items as RssItem[];
  } catch (err) {
    console.error(`[RSS] Failed to fetch ${feedUrl}:`, err);
    return [];
  }
}

export async function parseRssDeal(
  item: RssItem,
  feedName: string,
  category: 'chien' | 'chat' | 'nac' | 'tous'
): Promise<ParsedRssDeal | null> {
  try {
    const title = item.title?.trim();
    if (!title || !item.link) return null;

    const affiliateTag = process.env.AMAZON_ASSOCIATE_TAG || 'dealanimaux-21';
    const affiliateUrl = addAffiliateTag(item.link, affiliateTag);

    // Extract discount % from title (e.g. "-35%")
    const discountMatch = title.match(/[-−](\d+)\s*%/);
    const discountPercent = discountMatch ? parseInt(discountMatch[1]) : undefined;

    // Extract price from content
    const priceMatch = item.contentSnippet?.match(/(\d+[,.]?\d*)\s*€/);
    const price = priceMatch ? parseFloat(priceMatch[1].replace(',', '.')) : undefined;

    const imageUrl = item.enclosure?.url || '';
    const hash = hashContent(`${title}${item.link}`);

    const dealData: DealCreate = {
      title,
      slug: generateSlug(title),
      description: item.contentSnippet?.slice(0, 300),
      imageUrl,
      affiliateUrl,
      merchant: 'Amazon',
      category,
      tags: [category, 'amazon', 'camelcamelcamel'],
      source: 'rss',
      status: 'active',
      isVerified: true,
      isHot: (discountPercent ?? 0) >= 30,
      isFeatured: false,
      dealPrice: price,
      discountPercent,
    };

    return { hash, dealData };
  } catch (err) {
    console.error('[RSS] Parse error:', err);
    return null;
  }
}

export async function processAllFeeds(): Promise<ParsedRssDeal[]> {
  const results: ParsedRssDeal[] = [];

  for (const feed of RSS_FEEDS) {
    console.log(`[RSS] Processing: ${feed.name}`);
    const items = await fetchRssFeed(feed.url);

    for (const item of items) {
      const parsed = await parseRssDeal(item, feed.name, feed.category);
      if (parsed) results.push(parsed);
    }

    console.log(`[RSS] ${feed.name}: ${items.length} items fetched`);
  }

  return results;
}
