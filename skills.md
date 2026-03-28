# DealAnimaux — Skills & Architecture

## Stack

| Layer | Tech |
|-------|------|
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind CSS |
| Backend | Next.js API Routes (serverless) |
| Database | Firebase Firestore |
| Auth | Firebase Auth |
| Storage | Firebase Storage |
| Automation | Firebase Functions (Node.js) |
| Scraping | Python 3.11, BeautifulSoup4, Playwright |
| Hosting | Vercel (frontend) + Firebase (functions) |
| Social | Make.com webhooks |

---

## Features

### Homepage
- Feed de deals avec scroll infini (IntersectionObserver)
- Section Trending (deals les plus votés/cliqués)
- Filtres par catégorie (chien, chat, tous)
- Mobile-first, Tailwind responsive grid

### Page Deal
- Image + prix barré + badge réduction
- Bouton CTA sticky mobile + desktop
- Copie code promo one-click
- Votes 🔥👎 temps réel
- JSON-LD Schema.org pour SEO
- Meta OG/Twitter dynamiques

### Admin Panel
- Import RSS manuel
- Déclenchement scraping
- Liste scraped deals avec "Publier →"
- Statut réseaux sociaux

---

## Affiliation

### Amazon
- Tag: `dealanimaux-21`
- URL builder: `amazon.fr/dp/{ASIN}?tag=dealanimaux-21`
- ASIN extraction automatique

### Awin
- Publisher ID configurable
- Marchands: Animalis (15088), Auberdog (21512), Bitiba (14503), Zooplus (5649)

### Tracking clics
- Redirect via `/api/clicks?deal={id}&redirect={url}`
- Compteurs Firestore incrémentaux
- Log IP + userAgent + referrer

---

## Scraping Strategy

### Sites ciblés
| Site | Méthode | Priorité |
|------|---------|---------|
| Ma-Reduc | requests + BS4 | ⭐⭐⭐ |
| Animalis | requests + BS4 | ⭐⭐⭐ |
| Auberdog | requests + BS4 | ⭐⭐ |
| Bitiba | Playwright (JS) | ⭐⭐ |
| Reduc.fr | requests + BS4 | ⭐⭐ |
| Anipromo | requests + BS4 | ⭐⭐ |
| Groupon | Playwright (JS) | ⭐ |
| Veepee | Playwright (JS) | ⭐ |

### Pipeline
```
scrape → clean → dedup → Firestore (scrapedDeals)
                              ↓
                   Firebase Function (cron 30min après)
                              ↓
                   auto-promote si discount ≥ 20% ou code promo
                              ↓
                   deals (collection live)
```

### Anti-blocage
- Rotation User-Agent (fake-useragent)
- Délai aléatoire 1.5-4s entre requêtes
- Retry exponentiel (tenacity)
- Playwright pour sites JS

### Déduplication
- SHA1(siteName + title + url) = rawHash
- Check avant insert Firestore
- Skip si hash existant

---

## Automatisation

### Firebase Functions (Cron)

| Fonction | Schedule | Rôle |
|----------|---------|------|
| `rssImportCron` | `0 8,18 * * *` | Import CamelCamelCamel |
| `scrapingCron` | `30 8,18 * * *` | Auto-promote scraped deals |
| `autopostCron` | `0 9,13,19 * * *` | Post social 3x/jour |

### RSS
- Source: CamelCamelCamel Animalerie
- Fréquence: 2x/jour
- Déduplication par hash
- Ajout tag affilié Amazon auto

### Make.com Autopost
- Webhook: `POST /api/webhook/make`
- Top 3 deals par score (votes + clics)
- Réseaux: Facebook, Instagram, Twitter, Pinterest, TikTok
- Contenu généré: titre viral + hashtags + lien tracké

---

## Firebase Schema

```
deals/
  {id}/
    title, slug, description
    imageUrl, affiliateUrl
    merchant, category, tags[]
    source (rss|scraper|manual|amazon)
    status (active|expired|pending)
    isVerified, isHot, isFeatured
    discountPercent, discountAmount
    dealPrice, originalPrice, promoCode
    minPurchase, expiresAt
    votes, clicks, views
    sourceHash (dedup)
    createdAt, updatedAt

scrapedDeals/
  {id}/
    siteName, title, url
    promoCode, discountPercent
    price, minPurchase, expiresAt
    isVerified, imageUrl, rawHash
    importedAsDealId (null or dealId)
    scrapedAt

votes/
  {id}/ dealId, value, ip, createdAt

clicks/
  {id}/ dealId, ip, userAgent, referrer, createdAt

socialPosts/
  {id}/ dealId, network, status, title, hashtags, postedAt

rssFeeds/
  {id}/ name, url, isActive, lastFetchedAt, itemsImported

users/
  {id}/ email, displayName, role, votedDeals[], savedDeals[]
```

---

## SEO

- Slugs SEO: `titre-deal-XXXXXX`
- Meta title: `{titre} -{X}% | {marchand} | DealAnimaux`
- Meta description: réduction + code + description
- JSON-LD Schema.org Product + Offer
- OG + Twitter cards dynamiques
- ISR: revalidation toutes les 60s (pages deals), 5min (homepage)
- Sitemap: `/sitemap.xml`

---

## Roadmap

### Phase 1 — MVP (maintenant)
- [x] Next.js + Firebase setup
- [x] Feed deals + page deal
- [x] Affiliation Amazon + Awin
- [x] Scraper Python (8 sites)
- [x] RSS CamelCamelCamel
- [x] Admin panel
- [x] Autopost Make.com

### Phase 2 — Growth
- [ ] Authentification users (Google)
- [ ] Notifications push deals chauds
- [ ] Newsletter hebdo
- [ ] Alertes prix personnalisées
- [ ] Comparateur de prix

### Phase 3 — Scale
- [ ] API publique deals
- [ ] App mobile (React Native)
- [ ] Programme parrainage
- [ ] Tableau de bord revenus affiliation

---

## Déploiement

### Vercel
```bash
vercel env pull .env.local
vercel deploy --prod
```

### Firebase Functions
```bash
cd functions && npm install && npm run build
firebase deploy --only functions
```

### Firebase config (secrets)
```bash
firebase functions:config:set \
  affiliate.amazon_tag="dealanimaux-21" \
  make.webhook_url="https://hook.eu1.make.com/..." \
  make.webhook_secret="your_secret" \
  api.secret_key="your_key" \
  site.url="https://dealanimaux.fr"
```

### Scraper Python (cron serveur ou Cloud Run)
```bash
cd scraper
pip install -r requirements.txt
python main.py --playwright

# Cron 2x/jour
0 8,18 * * * cd /app/scraper && python main.py >> logs/cron.log 2>&1
```
