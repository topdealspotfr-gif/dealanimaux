# 🐾 DealAnimaux

> Plateforme de bons plans pour animaux de compagnie — type Dealabs, niche chiens & chats.

[![Next.js](https://img.shields.io/badge/Next.js-14-black)](https://nextjs.org)
[![Firebase](https://img.shields.io/badge/Firebase-Firestore-orange)](https://firebase.google.com)
[![Tailwind](https://img.shields.io/badge/Tailwind-3-blue)](https://tailwindcss.com)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-black)](https://vercel.com)

## Quickstart

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.local.example .env.local
# Edit .env.local with your Firebase + affiliate credentials

# 3. Run dev server
npm run dev
```

## Architecture

```
src/
├── app/                    # Next.js App Router pages
│   ├── page.tsx            # Homepage (feed + trending)
│   ├── deals/[slug]/       # Deal detail page
│   ├── admin/              # Admin panel
│   └── api/                # API routes
│       ├── deals/          # CRUD + pagination
│       ├── clicks/         # Click tracking + redirect
│       ├── votes/          # Vote system
│       ├── rss/            # RSS import trigger
│       └── webhook/make/   # Social autopost webhook
├── components/             # React components
├── services/               # Business logic
├── lib/                    # Firebase + utils
└── types/                  # TypeScript types

functions/                  # Firebase Functions (cron jobs)
├── src/rss.ts              # RSS cron 2x/day
├── src/scraping.ts         # Auto-promote scraped deals
└── src/autopost.ts         # Social post 3x/day

scraper/                    # Python scraper
├── main.py                 # Entry point
├── scrapers/               # 8 site-specific scrapers
└── utils/                  # Clean, dedup, export
```

## Environment Variables

See `.env.local.example` for all required variables.

## Scraper

```bash
cd scraper
pip install -r requirements.txt

# Dry run (test without saving)
python main.py --dry-run

# Run specific sites
python main.py --sites mareduc animalis

# Full run with Firebase upload
python main.py

# With Playwright (JS-heavy sites)
python main.py --playwright
```

## Deploy

```bash
# Frontend (Vercel)
vercel deploy --prod

# Firebase Functions
cd functions && npm run build
firebase deploy --only functions,firestore
```

## Revenue Model

1. **Amazon Affiliate** — tag `dealanimaux-21` sur tous les liens Amazon
2. **Awin Network** — Animalis, Bitiba, Zooplus, Auberdog
3. **Manual deals** — insertion admin de liens affiliés personnalisés

## License

MIT
