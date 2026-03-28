import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const dealId = searchParams.get('deal');
  const redirectUrl = searchParams.get('redirect');

  if (!dealId || !redirectUrl) {
    return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
  }

  try {
    // Track click in Firestore (fire-and-forget)
    const trackClick = async () => {
      const batch = adminDb.batch();

      // Increment deal click counter
      const dealRef = adminDb.collection('deals').doc(dealId);
      batch.update(dealRef, { clicks: FieldValue.increment(1) });

      // Log click event
      const clickRef = adminDb.collection('clicks').doc();
      batch.set(clickRef, {
        dealId,
        ip: req.ip ?? req.headers.get('x-forwarded-for') ?? 'unknown',
        userAgent: req.headers.get('user-agent') ?? '',
        referrer: req.headers.get('referer') ?? '',
        createdAt: FieldValue.serverTimestamp(),
      });

      await batch.commit();
    };

    trackClick().catch(console.error);

    // Redirect to affiliate URL
    return NextResponse.redirect(decodeURIComponent(redirectUrl), { status: 302 });
  } catch (err) {
    console.error('[API /clicks]', err);
    return NextResponse.redirect(decodeURIComponent(redirectUrl), { status: 302 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { dealId } = await req.json();
    if (!dealId) return NextResponse.json({ error: 'Missing dealId' }, { status: 400 });

    await adminDb.collection('deals').doc(dealId).update({
      clicks: FieldValue.increment(1),
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[API /clicks POST]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
