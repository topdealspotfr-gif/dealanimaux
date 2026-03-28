import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import Parser from 'rss-parser';

const db = admin.firestore();
const parser = new Parser();

const RSS_FEEDS = [
  {
    name: 'CamelCamelCamel Animalerie',
    url: 'https://fr.camelcamelcamel.com/top_drops/feed?bn=animalerie&d=10&i=1&s=relative&t=relative&',
    category: 'tous',
  },
];

interface ProcessResult {
  imported: number;
  skipped: number;
  errors: number;
}

async function processRssFeeds(): Promise<ProcessResult> {
  const result: ProcessResult = { imported: 0, skipped: 0, errors: 0 };

  for (const feed of RSS_FEEDS) {
    functions.logger.info(`[RSS] Processing: ${feed.name}`);
    try {
      const parsed = await parser.parseURL(feed.url);

      for (const item of parsed.items) {
        if (!item.title || !item.link) continue;

        const hash = Buffer.from(`${item.title}${item.link}`).toString('base64').slice(0, 40);

        // Deduplication
        const existing = await db
          .collection('deals')
          .where('sourceHash', '==', hash)
          .limit(1)
          .get();

        if (!existing.empty) {
          result.skipped++;
          continue;
        }

        // Extract discount
        const discountMatch = item.title.match(/[-−](\d+)\s*%/);
        const discountPercent = discountMatch ? parseInt(discountMatch[1]) : undefined;

        // Build affiliate URL
        const amazonTag = functions.config().affiliate?.amazon_tag ?? 'dealanimaux-21';
        let affiliateUrl = item.link;
        try {
          const u = new URL(item.link);
          u.searchParams.set('tag', amazonTag);
          affiliateUrl = u.toString();
        } catch {}

        // Generate slug
        const slug = item.title
          .toLowerCase()
          .replace(/[^a-z0-9\s-]/g, '')
          .replace(/\s+/g, '-')
          .slice(0, 80)
          + '-' + Date.now().toString(36);

        await db.collection('deals').add({
          title: item.title,
          slug,
          description: item.contentSnippet?.slice(0, 300) ?? '',
          imageUrl: (item as any).enclosure?.url ?? '',
          affiliateUrl,
          merchant: 'Amazon',
          category: feed.category,
          tags: [feed.category, 'amazon', 'rss'],
          source: 'rss',
          status: 'active',
          isVerified: true,
          isHot: (discountPercent ?? 0) >= 30,
          isFeatured: false,
          discountPercent: discountPercent ?? null,
          sourceHash: hash,
          votes: 0,
          clicks: 0,
          views: 0,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        result.imported++;
      }

      // Update feed stats
      await db.collection('rssFeeds').doc('camelcamelcamel').set(
        {
          name: feed.name,
          url: feed.url,
          isActive: true,
          lastFetchedAt: admin.firestore.FieldValue.serverTimestamp(),
          itemsImported: admin.firestore.FieldValue.increment(result.imported),
        },
        { merge: true }
      );
    } catch (err) {
      functions.logger.error(`[RSS] Error processing ${feed.name}:`, err);
      result.errors++;
    }
  }

  return result;
}

// ─── Cron: 2x per day (08:00 and 18:00 Paris time) ───────────────────────────

export const rssImportCron = functions
  .region('europe-west1')
  .pubsub.schedule('0 8,18 * * *')
  .timeZone('Europe/Paris')
  .onRun(async () => {
    functions.logger.info('[RSS Cron] Starting RSS import...');
    const result = await processRssFeeds();
    functions.logger.info('[RSS Cron] Done:', result);
    return null;
  });

// ─── HTTP trigger (for manual/admin use) ─────────────────────────────────────

export const rssImportHttp = functions
  .region('europe-west1')
  .https.onRequest(async (req, res) => {
    const authHeader = req.headers.authorization;
    const expectedKey = functions.config().api?.secret_key;

    if (expectedKey && authHeader !== `Bearer ${expectedKey}`) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const result = await processRssFeeds();
    res.json({ success: true, ...result });
  });
