"""
Export utilities: CSV and JSON for scraped deals.
"""

import json
import csv
from datetime import datetime
from pathlib import Path
from typing import List
from loguru import logger
from ..scrapers.base import ScrapedDeal


def export_to_csv(deals: List[ScrapedDeal], output_dir: str = 'exports') -> str:
    """Export deals to CSV file."""
    Path(output_dir).mkdir(exist_ok=True)
    filename = f"{output_dir}/deals_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"

    fieldnames = [
        'site_name', 'title', 'url', 'category',
        'promo_code', 'discount_percent', 'discount_amount',
        'price', 'min_purchase', 'expires_at', 'is_verified',
        'image_url', 'raw_hash',
    ]

    with open(filename, 'w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for deal in deals:
            row = {
                'site_name': deal.site_name,
                'title': deal.title,
                'url': deal.url,
                'category': deal.category,
                'promo_code': deal.promo_code or '',
                'discount_percent': deal.discount_percent or '',
                'discount_amount': deal.discount_amount or '',
                'price': deal.price or '',
                'min_purchase': deal.min_purchase or '',
                'expires_at': deal.expires_at or '',
                'is_verified': deal.is_verified,
                'image_url': deal.image_url or '',
                'raw_hash': deal.raw_hash,
            }
            writer.writerow(row)

    logger.success(f"[Export] CSV saved: {filename} ({len(deals)} deals)")
    return filename


def export_to_json(deals: List[ScrapedDeal], output_dir: str = 'exports') -> str:
    """Export deals to JSON file."""
    Path(output_dir).mkdir(exist_ok=True)
    filename = f"{output_dir}/deals_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"

    data = {
        'exported_at': datetime.now().isoformat(),
        'total': len(deals),
        'deals': [deal.to_firestore() for deal in deals],
    }

    with open(filename, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

    logger.success(f"[Export] JSON saved: {filename} ({len(deals)} deals)")
    return filename
