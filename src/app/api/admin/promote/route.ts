import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { ScrapedDeal } from '@/types';
import { generateSlug } from '@/lib/utils';
import { FieldValue } from 'firebase-admin/firestore';

export async function POST(req: NextRequest) {
  try {
    const { scrapedDealId } = await req.json();
    if (!scrapedDealId) {
      return NextResponse.json({ error: 'Missing scrapedDealId' }, { status: 400 });
    }

    const scrapedDoc = await adminDb.collection('scrapedDeals').doc(scrapedDealId).get();
    if (!scrapedDoc.exists) {
      return NextResponse.json({ error: 'Scraped deal not found' }, { status: 404 });
    }

    const scraped = { id: scrapedDoc.id, ...scrapedDoc.data() } as ScrapedDeal;

    if (scraped.importedAsDealId) {
      return NextResponse.json({ error: 'Already imported', dealId: scraped.importedAsDealId }, { status: 409 });
    }

    // Create live deal
    const dealRef = await adminDb.collection('deals').add({
      title: scraped.title,
      slug: generateSlug(scraped.title),
      imageUrl: scraped.imageUrl ?? '',
      affiliateUrl: scraped.url,
      merchant: scraped.siteName,
      category: scraped.category ?? 'tous',
      tags: [scraped.category ?? 'tous', scraped.siteName.toLowerCase()],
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
      votes: 0,
      clicks: 0,
      views: 0,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    // Mark scraped deal as imported
    await scrapedDoc.ref.update({ importedAsDealId: dealRef.id });

    return NextResponse.json({ success: true, dealId: dealRef.id });
  } catch (err) {
    console.error('[API admin/promote]', err);
    return NextResponse.json({ error: String(err), success: false }, { status: 500 });
  }
}
