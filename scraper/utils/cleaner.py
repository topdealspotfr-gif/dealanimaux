"""
Data cleaning utilities for scraped deals.
Normalizes text, validates fields, sanitizes URLs.
"""

import re
from typing import Optional
from ..scrapers.base import ScrapedDeal


def _normalize_title(title: str) -> str:
    """Clean and normalize deal title."""
    # Remove extra whitespace
    title = re.sub(r'\s+', ' ', title).strip()
    # Remove trailing punctuation
    title = title.rstrip('.,;:')
    # Capitalize first letter
    return title[0].upper() + title[1:] if title else title


def _validate_url(url: str) -> bool:
    """Basic URL validation."""
    return url.startswith('http') and '.' in url


def _normalize_promo_code(code: Optional[str]) -> Optional[str]:
    """Normalize promo code: uppercase, strip spaces."""
    if not code:
        return None
    code = code.upper().strip().replace(' ', '')
    # Must be alphanumeric, 3-20 chars
    if re.match(r'^[A-Z0-9]{3,20}$', code):
        return code
    return None


def clean_deal(deal: ScrapedDeal) -> Optional[ScrapedDeal]:
    """
    Clean and validate a scraped deal.
    Returns None if the deal is invalid/low quality.
    """
    # Validate title
    if not deal.title or len(deal.title) < 5:
        return None

    deal.title = _normalize_title(deal.title)

    # Validate URL
    if not _validate_url(deal.url):
        return None

    # Clean promo code
    deal.promo_code = _normalize_promo_code(deal.promo_code)

    # Validate discount ranges
    if deal.discount_percent is not None:
        if not (5 <= deal.discount_percent <= 95):
            deal.discount_percent = None

    # Validate price
    if deal.price is not None:
        if deal.price <= 0 or deal.price > 10000:
            deal.price = None

    # Must have either a promo code or meaningful discount
    if not deal.promo_code and (deal.discount_percent is None or deal.discount_percent < 10):
        return None

    # Truncate long titles
    if len(deal.title) > 200:
        deal.title = deal.title[:197] + '...'

    return deal
