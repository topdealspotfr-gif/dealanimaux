import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';

export async function POST(req: NextRequest) {
  try {
    const { dealId, value } = await req.json();

    if (!dealId || ![-1, -2, 1, 2].includes(value)) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }

    // Clamp delta to [-1, 1]
    const delta = Math.max(-1, Math.min(1, value));

    await adminDb.collection('deals').doc(dealId).update({
      votes: FieldValue.increment(delta),
    });

    // Log vote
    const ip = req.ip ?? req.headers.get('x-forwarded-for') ?? 'unknown';
    await adminDb.collection('votes').add({
      dealId,
      value: delta,
      ip,
      createdAt: FieldValue.serverTimestamp(),
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[API /votes]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
