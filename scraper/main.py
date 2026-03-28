#!/usr/bin/env python3
"""
DealAnimaux Scraper — Main entry point
======================================

Usage:
    python main.py                     # Run all scrapers
    python main.py --sites animalis mareduc  # Run specific scrapers
    python main.py --export-only       # Export without uploading to Firebase
    python main.py --dry-run           # Scrape but don't save
    python main.py --playwright        # Enable Playwright for JS sites

Environment variables:
    FIREBASE_SERVICE_ACCOUNT_PATH  Path to service account JSON
    FIREBASE_SERVICE_ACCOUNT_KEY   Service account JSON string (alternative)
"""

import argparse
import sys
from pathlib import Path
from loguru import logger
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Add parent dir to path
sys.path.insert(0, str(Path(__file__).parent))

from scrapers import (
    ALL_SCRAPERS,
    AnimalisScraper, AuberdogScraper, BitibaScraper, MareducScraper,
    ReducfrScraper, AnipromoScraper, GrouponScraper, VeepeeScraper,
)
from utils import Deduplicator, clean_deal, export_to_csv, export_to_json
from firebase_client import upload_deals

SCRAPER_MAP = {
    'animalis': AnimalisScraper,
    'auberdog': AuberdogScraper,
    'bitiba': BitibaScraper,
    'mareduc': MareducScraper,
    'reducfr': ReducfrScraper,
    'anipromo': AnipromoScraper,
    'groupon': GrouponScraper,
    'veepee': VeepeeScraper,
}

# Configure logging
logger.remove()
logger.add(
    sys.stdout,
    format="<green>{time:HH:mm:ss}</green> | <level>{level: <8}</level> | {message}",
    level="INFO",
)
logger.add(
    "logs/scraper_{time:YYYY-MM-DD}.log",
    rotation="1 day",
    retention="7 days",
    level="DEBUG",
)


def parse_args():
    parser = argparse.ArgumentParser(description='DealAnimaux Scraper')
    parser.add_argument(
        '--sites', nargs='+', choices=list(SCRAPER_MAP.keys()),
        help='Specific sites to scrape (default: all)'
    )
    parser.add_argument('--export-only', action='store_true', help='Export CSV/JSON without Firebase upload')
    parser.add_argument('--dry-run', action='store_true', help='Scrape but don\'t save anywhere')
    parser.add_argument('--playwright', action='store_true', help='Enable Playwright for JS-heavy sites')
    parser.add_argument('--no-export', action='store_true', help='Skip CSV/JSON export')
    return parser.parse_args()


def main():
    args = parse_args()

    # Select scrapers
    if args.sites:
        scrapers_to_run = [SCRAPER_MAP[s] for s in args.sites]
    else:
        scrapers_to_run = ALL_SCRAPERS

    logger.info(f"🐾 DealAnimaux Scraper starting — {len(scrapers_to_run)} sites")

    all_deals = []

    # ── Run scrapers ──────────────────────────────────────────────────────────
    for ScraperClass in scrapers_to_run:
        scraper = ScraperClass(use_playwright=args.playwright)
        raw_deals = scraper.run()
        all_deals.extend(raw_deals)

    logger.info(f"📦 Total raw deals: {len(all_deals)}")

    # ── Clean deals ───────────────────────────────────────────────────────────
    cleaned = []
    for deal in all_deals:
        cleaned_deal = clean_deal(deal)
        if cleaned_deal:
            cleaned.append(cleaned_deal)

    logger.info(f"✅ After cleaning: {len(cleaned)} deals")

    # ── Deduplicate ───────────────────────────────────────────────────────────
    deduplicator = Deduplicator()
    unique_deals = deduplicator.filter(cleaned)

    logger.info(f"🔁 After dedup: {len(unique_deals)} unique deals")

    if args.dry_run:
        logger.info("🧪 Dry run mode — not saving")
        for d in unique_deals[:5]:
            logger.info(f"  [{d.site_name}] {d.title[:60]} | code={d.promo_code} | -{d.discount_percent}%")
        return

    # ── Export ────────────────────────────────────────────────────────────────
    if not args.no_export:
        Path('logs').mkdir(exist_ok=True)
        csv_file = export_to_csv(unique_deals)
        json_file = export_to_json(unique_deals)
        logger.info(f"📄 Exported: {csv_file}, {json_file}")

    # ── Upload to Firebase ────────────────────────────────────────────────────
    if not args.export_only:
        stats = upload_deals(unique_deals)
        logger.success(
            f"🔥 Firebase upload complete: "
            f"{stats['uploaded']} uploaded, "
            f"{stats['skipped']} skipped, "
            f"{stats['errors']} errors"
        )
    else:
        logger.info("📁 Export-only mode — skipping Firebase upload")


if __name__ == '__main__':
    main()
