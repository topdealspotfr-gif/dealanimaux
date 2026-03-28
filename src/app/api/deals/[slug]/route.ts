import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { Deal } from '@/types';
import { FieldValue } from 'firebase-admin/firestore';

export async function GET(req: NextRequest, { params }: { params: { slug: string } }) {
  try {
    const { slug } = params;

    const snapshot = await adminDb
      .collection('deals')
      .where('slug', '==', slug)
      .where('status', '==', 'active')
      .limit(1)
      .get();

    if (snapshot.empty) {
      return NextResponse.json({ error: 'Deal not found', success: false }, { status: 404 });
    }

    const doc = snapshot.docs[0];
    const deal = { id: doc.id, ...doc.data() } as Deal;

    // Increment view count (fire-and-forget)
    doc.ref.update({ views: FieldValue.increment(1) }).catch(console.error);

    return NextResponse.json(deal);
  } catch (err) {
    console.error('[API /deals/[slug]]', err);
    return NextResponse.json({ error: 'Internal server error', success: false }, { status: 500 });
  }
}
