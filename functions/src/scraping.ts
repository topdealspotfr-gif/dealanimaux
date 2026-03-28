import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

const db = admin.firestore();

/**
 * Firebase Function that processes scraped deals stored by the Python scraper.
 * The Python scraper writes to Firestore `scrapedDeals` collection.
 * This function auto-promotes high-quality scraped deals to live deals.
 */

// ─── Auto-promote scraped deals ───────────────────────────────────────────────

async function autoPromoteScrapedDeals(): Promise<{ promoted: number; skipped: number }> {
  const result = { promoted: 0, skipped: 0 };

  const snapshot = await db
    .collection('scrapedDeals')
    .where('importedAsDealId', '==', null)
    .where('isVerified', '==', true)
    .orderBy('scrapedAt', 'desc')
    .limit(50)
    .get();

  for (const doc of snapshot.docs) {
    const scraped = doc.data();

    // Only auto-promote deals with significant discount
    const hasGoodDiscount = (scraped.discountPercent ?? 0) >= 20 || scraped.promoCode;
    if (!hasGoodDiscount) {
      result.skipped++;
      continue;
    }

    // Dedup check by URL
    const urlHash = Buffer.from(scraped.url).toString('base64').slice(0, 40);
    const existing = await db
      .collection('deals')
      .where('sourceHash', '==', urlHash)
      .limit(1)
      .get();

    if (!existing.empty) {
      await doc.ref.update({ importedAsDealId: existing.docs[0].id });
      result.skipped++;
      continue;
    }

    const slug =
      (scraped.title as string)
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/\s+/g, '-')
        .slice(0, 80) +
      '-' +
      Date.now().toString(36);

    const dealRef = await db.collection('deals').add({
      title: scraped.title,
      slug,
      imageUrl: scraped.imageUrl ?? '',
      affiliateUrl: scraped.url,
      merchant: scraped.siteName,
      category: scraped.category ?? 'tous',
      tags: [scraped.category ?? 'tous', scraped.siteName?.toLowerCase() ?? ''],
      source: 'scraper',
      status: 'active',
      isVerified: scraped.isVerified ?? false,
      isHot: (scraped.discountPercent ?? 0) >= 30,
      isFeatured: false,
      promoCode: scraped.promoCode ?? null,
      discountPercent: scraped.discountPercent ?? null,
      discountAmount: scraped.discountAmount ?? null,
      dealPrice: scraped.price ?? null,
      minPurchase: scraped.minPurchase ?? null,
      sourceHash: urlHash,
      votes: 0,
      clicks: 0,
      views: 0,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    await doc.ref.update({ importedAsDealId: dealRef.id });
    result.promoted++;
  }

  return result;
}

// ─── Cron: runs 2x per day after scraper runs ─────────────────────────────────

export const scrapingCron = functions
  .region('europe-west1')
  .pubsub.schedule('30 8,18 * * *')
  .timeZone('Europe/Paris')
  .onRun(async () => {
    functions.logger.info('[Scraping Cron] Auto-promoting scraped deals...');
    const result = await autoPromoteScrapedDeals();
    functions.logger.info('[Scraping Cron] Done:', result);
    return null;
  });

// ─── HTTP trigger ─────────────────────────────────────────────────────────────

export const scrapingHttp = functions
  .region('europe-west1')
  .https.onRequest(async (req, res) => {
    const authHeader = req.headers.authorization;
    const expectedKey = functions.config().api?.secret_key;

    if (expectedKey && authHeader !== `Bearer ${expectedKey}`) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const result = await autoPromoteScrapedDeals();
    res.json({ success: true, ...result });
  });
