import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';
import { Deal } from '@/types';
import { postToSocialViaWebhook } from '@/services/social.service';

/**
 * POST /api/webhook/make
 *
 * Called by Make.com automations OR by our system to trigger social posting.
 * Supports two modes:
 *   1. autopost: picks top deals and posts them
 *   2. single: posts a specific deal ID
 */
export async function POST(req: NextRequest) {
  try {
    const secret = req.headers.get('x-webhook-secret');
    if (secret !== process.env.MAKE_WEBHOOK_SECRET && secret !== process.env.API_SECRET_KEY) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { mode = 'autopost', dealId, networks = ['facebook', 'instagram', 'twitter'] } = body;

    let deals: Deal[] = [];

    if (mode === 'single' && dealId) {
      const doc = await adminDb.collection('deals').doc(dealId).get();
      if (doc.exists) {
        deals = [{ id: doc.id, ...doc.data() } as Deal];
      }
    } else {
      // Autopost: pick top 3 active deals by score
      const snapshot = await adminDb
        .collection('deals')
        .where('status', '==', 'active')
        .orderBy('votes', 'desc')
        .limit(10)
        .get();
      deals = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Deal)).slice(0, 3);
    }

    if (!deals.length) {
      return NextResponse.json({ success: true, message: 'No deals to post' });
    }

    const results = [];
    for (const deal of deals) {
      const postResults = await postToSocialViaWebhook(deal, networks);
      results.push({ dealId: deal.id, title: deal.title, results: postResults });

      // Log social posts in Firestore
      for (const r of postResults) {
        if (r.success) {
          await adminDb.collection('socialPosts').add({
            dealId: deal.id,
            network: r.network,
            status: 'posted',
            postedAt: FieldValue.serverTimestamp(),
            createdAt: FieldValue.serverTimestamp(),
          });
        }
      }
    }

    return NextResponse.json({ success: true, results });
  } catch (err) {
    console.error('[API /webhook/make]', err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
