import { NextRequest, NextResponse } from 'next/server';
import { processAllFeeds } from '@/services/rss.service';
import { adminDb } from '@/lib/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import { hashContent } from '@/lib/utils';
import { generateSlug } from '@/lib/utils';

export async function POST(req: NextRequest) {
  try {
    // Allow Firebase Functions cron or admin requests
    const apiKey = req.headers.get('x-api-key');
    const isInternal = req.headers.get('x-firebase-functions') === '1';

    if (!isInternal && apiKey !== process.env.API_SECRET_KEY) {
      return NextResponse.json({ error: 'Unauthorized', success: false }, { status: 401 });
    }

    const feeds = await processAllFeeds();
    let imported = 0;
    let skipped = 0;

    for (const { hash, dealData } of feeds) {
      // Deduplication: check if hash already exists
      const existing = await adminDb
        .collection('deals')
        .where('sourceHash', '==', hash)
        .limit(1)
        .get();

      if (!existing.empty) {
        skipped++;
        continue;
      }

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

    // Update RSS feed stats
    await adminDb.collection('rssFeeds').doc('camelcamelcamel').set(
      {
        lastFetchedAt: FieldValue.serverTimestamp(),
        itemsImported: FieldValue.increment(imported),
      },
      { merge: true }
    );

    return NextResponse.json({
      success: true,
      imported,
      skipped,
      total: feeds.length,
    });
  } catch (err) {
    console.error('[API /rss]', err);
    return NextResponse.json({ error: String(err), success: false }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const apiKey = searchParams.get('key');

    // Allow triggering import via GET with key param (admin convenience)
    if (apiKey === process.env.API_SECRET_KEY) {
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

      return NextResponse.json({ success: true, imported, skipped, total: feeds.length });
    }

    // Without key → return feed stats
    const snapshot = await adminDb.collection('rssFeeds').get();
    const feedList = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    return NextResponse.json({ feeds: feedList, success: true });
  } catch (err) {
    return NextResponse.json({ error: String(err), success: false }, { status: 500 });
  }
}
