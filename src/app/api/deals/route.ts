import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { Deal, DealCategory } from '@/types';
import { FieldValue } from 'firebase-admin/firestore';

const DEALS_COLLECTION = 'deals';
const PAGE_SIZE = 20;

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const category = searchParams.get('category') as DealCategory | null;
    const trending = searchParams.get('trending') === 'true';
    const lastId = searchParams.get('lastId');
    const limitParam = parseInt(searchParams.get('limit') ?? `${PAGE_SIZE}`, 10);

    let query = adminDb
      .collection(DEALS_COLLECTION)
      .where('status', '==', 'active');

    if (category && category !== 'tous') {
      query = query.where('category', '==', category) as any;
    }

    if (trending) {
      query = query.orderBy('votes', 'desc').orderBy('clicks', 'desc') as any;
    } else {
      query = query.orderBy('createdAt', 'desc') as any;
    }

    if (lastId) {
      const lastDoc = await adminDb.collection(DEALS_COLLECTION).doc(lastId).get();
      if (lastDoc.exists) {
        query = query.startAfter(lastDoc) as any;
      }
    }

    const size = Math.min(limitParam, 50);
    query = query.limit(size + 1) as any;

    const snapshot = await query.get();
    const docs = snapshot.docs;
    const hasMore = docs.length > size;
    const items: Deal[] = docs.slice(0, size).map((d) => ({
      id: d.id,
      ...d.data(),
    })) as Deal[];

    return NextResponse.json({
      items,
      hasMore,
      lastId: items[items.length - 1]?.id,
      success: true,
    });
  } catch (err) {
    console.error('[API /deals GET]', err);
    return NextResponse.json({ error: 'Internal server error', success: false }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = req.headers.get('x-api-key');
    if (apiKey !== process.env.API_SECRET_KEY) {
      return NextResponse.json({ error: 'Unauthorized', success: false }, { status: 401 });
    }

    const body = await req.json();

    const dealRef = await adminDb.collection(DEALS_COLLECTION).add({
      ...body,
      votes: 0,
      clicks: 0,
      views: 0,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return NextResponse.json({ id: dealRef.id, success: true }, { status: 201 });
  } catch (err) {
    console.error('[API /deals POST]', err);
    return NextResponse.json({ error: 'Internal server error', success: false }, { status: 500 });
  }
}
