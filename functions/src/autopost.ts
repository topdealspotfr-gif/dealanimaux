import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

const db = admin.firestore();

interface Deal {
  id: string;
  title: string;
  merchant: string;
  affiliateUrl: string;
  imageUrl: string;
  category: string;
  discountPercent?: number;
  promoCode?: string;
  dealPrice?: number;
  votes: number;
  clicks: number;
}

function buildViralTitle(deal: Deal): string {
  const emojis = ['🐾', '🐕', '🐈', '🦴', '🐱', '🐶'];
  const emoji = emojis[Math.floor(Math.random() * emojis.length)];

  if ((deal.discountPercent ?? 0) >= 50) {
    return `${emoji} INCROYABLE ! -${deal.discountPercent}% sur ${deal.title} chez ${deal.merchant} !`;
  }
  if (deal.promoCode) {
    return `${emoji} Code promo ${deal.merchant} : ${deal.promoCode} — ${deal.title}`;
  }
  return `${emoji} Bon plan ${deal.merchant} : ${deal.title}`;
}

function buildDescription(deal: Deal, network: string): string {
  const siteUrl = functions.config().site?.url ?? 'https://dealanimaux.fr';
  const trackedUrl = `${siteUrl}/api/clicks?deal=${deal.id}&redirect=${encodeURIComponent(deal.affiliateUrl)}`;

  const parts: string[] = [];
  if (deal.discountPercent) parts.push(`🏷️ ${deal.discountPercent}% de réduction`);
  if (deal.promoCode) parts.push(`💰 Code : ${deal.promoCode}`);
  if (deal.dealPrice) parts.push(`💶 À seulement ${deal.dealPrice}€`);
  parts.push(`👉 ${trackedUrl}`);

  if (network === 'twitter') return parts.slice(0, 3).join('\n');
  return parts.join('\n');
}

const HASHTAGS: Record<string, string[]> = {
  chien: ['#dealanimaux', '#bonplan', '#chien', '#dog', '#doglovers', '#promo', '#petcare'],
  chat: ['#dealanimaux', '#bonplan', '#chat', '#cat', '#catlovers', '#promo', '#petcare'],
  tous: ['#dealanimaux', '#bonplan', '#animaux', '#pets', '#promo', '#petlovers'],
};

// ─── Cron: 3x per day (09:00, 13:00, 19:00) ──────────────────────────────────

export const autopostCron = functions
  .region('europe-west1')
  .pubsub.schedule('0 9,13,19 * * *')
  .timeZone('Europe/Paris')
  .onRun(async () => {
    const webhookUrl = functions.config().make?.webhook_url;
    const webhookSecret = functions.config().make?.webhook_secret;

    if (!webhookUrl) {
      functions.logger.warn('[Autopost] Make webhook URL not configured');
      return null;
    }

    // Get top 3 hot active deals
    const snapshot = await db
      .collection('deals')
      .where('status', '==', 'active')
      .orderBy('votes', 'desc')
      .limit(10)
      .get();

    const deals: Deal[] = snapshot.docs
      .map((d) => ({ id: d.id, ...d.data() } as Deal))
      .slice(0, 3);

    const networks = ['facebook', 'instagram', 'twitter', 'pinterest'];

    for (const deal of deals) {
      for (const network of networks) {
        const hashtags = HASHTAGS[deal.category] ?? HASHTAGS['tous'];
        const payload = {
          dealId: deal.id,
          network,
          title: buildViralTitle(deal),
          description: buildDescription(deal, network),
          hashtags: hashtags.join(' '),
          imageUrl: deal.imageUrl,
          link: deal.affiliateUrl,
          merchant: deal.merchant,
          discountPercent: deal.discountPercent,
          promoCode: deal.promoCode,
        };

        try {
          const { default: fetch } = await import('node-fetch');
          const res = await fetch(webhookUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(webhookSecret ? { 'X-Webhook-Secret': webhookSecret } : {}),
            },
            body: JSON.stringify(payload),
          });

          if (res.ok) {
            await db.collection('socialPosts').add({
              dealId: deal.id,
              network,
              status: 'posted',
              title: payload.title,
              hashtags: payload.hashtags,
              postedAt: admin.firestore.FieldValue.serverTimestamp(),
              createdAt: admin.firestore.FieldValue.serverTimestamp(),
            });
            functions.logger.info(`[Autopost] ✅ Posted to ${network}: ${deal.title}`);
          }
        } catch (err) {
          functions.logger.error(`[Autopost] ❌ Failed ${network}:`, err);
        }

        // Stagger requests
        await new Promise((r) => setTimeout(r, 500));
      }
    }

    return null;
  });
