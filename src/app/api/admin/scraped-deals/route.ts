import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { ScrapedDeal } from '@/types';

export async function GET(req: NextRequest) {
  try {
    const snapshot = await adminDb
      .collection('scrapedDeals')
      .orderBy('scrapedAt', 'desc')
      .limit(100)
      .get();

    const items: ScrapedDeal[] = snapshot.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    })) as ScrapedDeal[];

    return NextResponse.json({ items, success: true });
  } catch (err) {
    console.error('[API admin/scraped-deals]', err);
    return NextResponse.json({ error: String(err), success: false }, { status: 500 });
  }
}
