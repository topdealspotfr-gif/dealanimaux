import { Deal, SocialNetwork } from '@/types';
import { generateViralTitle, generateHashtags } from '@/lib/utils';
import { buildTrackedUrl } from './affiliate.service';

// ─── Make.com Webhook Payload ─────────────────────────────────────────────────

interface MakeWebhookPayload {
  dealId: string;
  network: SocialNetwork;
  title: string;
  description: string;
  hashtags: string;
  imageUrl: string;
  link: string;
  merchant: string;
  discountPercent?: number;
  promoCode?: string;
  price?: number;
}

// ─── Content generators ───────────────────────────────────────────────────────

export function generateSocialContent(deal: Deal, network: SocialNetwork): MakeWebhookPayload {
  const title = generateViralTitle({
    title: deal.title,
    discountPercent: deal.discountPercent,
    promoCode: deal.promoCode,
    merchant: deal.merchant,
  });

  const hashtags = generateHashtags(deal.category, deal.merchant);

  const trackedUrl = buildTrackedUrl(deal.id, deal.affiliateUrl);

  const description = buildDescription(deal, network);

  return {
    dealId: deal.id,
    network,
    title,
    description,
    hashtags: hashtags.join(' '),
    imageUrl: deal.imageUrl,
    link: trackedUrl,
    merchant: deal.merchant,
    discountPercent: deal.discountPercent,
    promoCode: deal.promoCode,
    price: deal.dealPrice,
  };
}

function buildDescription(deal: Deal, network: SocialNetwork): string {
  const parts: string[] = [];

  if (deal.discountPercent) parts.push(`🏷️ ${deal.discountPercent}% de réduction`);
  if (deal.promoCode) parts.push(`💰 Code : ${deal.promoCode}`);
  if (deal.dealPrice) parts.push(`💶 À seulement ${deal.dealPrice}€`);
  if (deal.minPurchase) parts.push(`⚠️ Minimum d'achat : ${deal.minPurchase}€`);

  parts.push(`👉 Voir l'offre : ${buildTrackedUrl(deal.id, deal.affiliateUrl)}`);

  if (network === 'twitter') {
    return parts.slice(0, 3).join('\n');
  }

  return parts.join('\n');
}

// ─── Make.com Webhook sender ─────────────────────────────────────────────────

export async function postToSocialViaWebhook(
  deal: Deal,
  networks: SocialNetwork[] = ['facebook', 'instagram', 'twitter']
): Promise<{ network: SocialNetwork; success: boolean; error?: string }[]> {
  const webhookUrl = process.env.MAKE_WEBHOOK_URL;
  const secret = process.env.MAKE_WEBHOOK_SECRET;

  if (!webhookUrl) {
    console.warn('[Social] MAKE_WEBHOOK_URL not configured');
    return networks.map((n) => ({ network: n, success: false, error: 'Webhook not configured' }));
  }

  const results = await Promise.all(
    networks.map(async (network) => {
      const payload = generateSocialContent(deal, network);
      try {
        const res = await fetch(webhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(secret ? { 'X-Webhook-Secret': secret } : {}),
          },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}: ${await res.text()}`);
        }

        return { network, success: true };
      } catch (err) {
        console.error(`[Social] Failed to post to ${network}:`, err);
        return { network, success: false, error: String(err) };
      }
    })
  );

  return results;
}

// ─── Scheduled autopost (called by Firebase Functions) ───────────────────────

export async function scheduleAutopost(deals: Deal[]): Promise<void> {
  if (!deals.length) return;

  // Pick top 3 deals by vote+click score
  const scored = deals
    .filter((d) => d.status === 'active')
    .sort((a, b) => b.votes + b.clicks - (a.votes + a.clicks))
    .slice(0, 3);

  const networks: SocialNetwork[] = ['facebook', 'instagram', 'twitter', 'pinterest'];

  for (const deal of scored) {
    await postToSocialViaWebhook(deal, networks);
    // Stagger requests
    await new Promise((r) => setTimeout(r, 1000));
  }
}
