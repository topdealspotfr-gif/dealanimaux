import { NextRequest, NextResponse } from 'next/server';
import { processAllFeeds } from '@/services/rss.service';
import { adminDb } from '@/lib/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import { generateSlug } from '@/lib/utils';

// Called automatically by Vercel Cron or cron-job.org
export async function GET(req: NextRequest) {
  // Vercel Cron passe automatiquement Authorization: Bearer CRON_SECRET
  const authHeader = req.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  // Accepte aussi l'appel manuel via API_SECRET_KEY (pour tests)
  const manualKey = req.nextUrl.searchParams.get('key');
  const isManual = manualKey === process.env.API_SECRET_KEY;
  const isVercelCron = cronSecret && authHeader === `Bearer ${cronSecret}`;

  if (!isVercelCron && !isManual) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const feeds = await processAllFeeds();
    let imported = 0;
    let skipped = 0;

    for (const { hash, dealData } of feeds) {
      const existing = await adminDb
        .collection('deals')
        .where('sourceHash', '==', hash)
        .limit(1)
        .get();

      if (!existing.empty) { skipped++; continue; }

      const slug = generateSlug(dealData.title);
      await adminDb.collection('deals').add({
        ...dealData,
        slug,
        sourceHash: hash,
        votes: 0,
        clicks: 0,
        views: 0,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      imported++;
    }

    await adminDb.collection('rssFeeds').doc('camelcamelcamel').set(
      { lastFetchedAt: FieldValue.serverTimestamp(), itemsImported: FieldValue.increment(imported) },
      { merge: true }
    );

    console.log(`[Cron RSS] imported=${imported} skipped=${skipped}`);
    return NextResponse.json({ success: true, imported, skipped, total: feeds.length });
  } catch (err) {
    console.error('[Cron RSS]', err);
    return NextResponse.json({ error: String(err), success: false }, { status: 500 });
  }
}
