"""
Base scraper class with shared utilities:
- User-agent rotation
- Retry logic
- HTML parsing helpers
- Data normalization
"""

import re
import time
import hashlib
import random
from abc import ABC, abstractmethod
from dataclasses import dataclass, field, asdict
from datetime import datetime
from typing import Optional, List, Dict, Any

import requests
from bs4 import BeautifulSoup
from fake_useragent import UserAgent
from loguru import logger
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type

ua = UserAgent()

HEADERS_POOL = [
    {
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Cache-Control': 'max-age=0',
    },
]


@dataclass
class ScrapedDeal:
    site_name: str
    title: str
    url: str
    category: str = 'tous'
    promo_code: Optional[str] = None
    discount_percent: Optional[int] = None
    discount_amount: Optional[float] = None
    price: Optional[float] = None
    min_purchase: Optional[float] = None
    expires_at: Optional[str] = None
    is_verified: bool = False
    image_url: Optional[str] = None
    raw_hash: str = field(default='')

    def __post_init__(self):
        if not self.raw_hash:
            self.raw_hash = hashlib.sha1(
                f"{self.site_name}{self.title}{self.url}".encode()
            ).hexdigest()

    def to_firestore(self) -> Dict[str, Any]:
        """Convert to Firestore-ready dict."""
        d = asdict(self)
        # Convert snake_case to camelCase for Firestore
        return {
            'siteName': d['site_name'],
            'title': d['title'],
            'url': d['url'],
            'category': d['category'],
            'promoCode': d['promo_code'],
            'discountPercent': d['discount_percent'],
            'discountAmount': d['discount_amount'],
            'price': d['price'],
            'minPurchase': d['min_purchase'],
            'expiresAt': d['expires_at'],
            'isVerified': d['is_verified'],
            'imageUrl': d['image_url'],
            'rawHash': d['raw_hash'],
            'importedAsDealId': None,
        }


class BaseScraper(ABC):
    """Abstract base scraper with shared utilities."""

    SITE_NAME: str = ''
    BASE_URL: str = ''
    CATEGORY: str = 'tous'

    # Delays (seconds) to be polite
    MIN_DELAY = 1.5
    MAX_DELAY = 4.0

    def __init__(self, use_playwright: bool = False):
        self.session = requests.Session()
        self.use_playwright = use_playwright
        self._rotate_headers()

    def _rotate_headers(self):
        """Rotate User-Agent and headers."""
        headers = random.choice(HEADERS_POOL).copy()
        try:
            headers['User-Agent'] = ua.random
        except Exception:
            headers['User-Agent'] = (
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
                'AppleWebKit/537.36 (KHTML, like Gecko) '
                'Chrome/120.0.0.0 Safari/537.36'
            )
        self.session.headers.update(headers)

    def _sleep(self):
        """Polite delay between requests."""
        time.sleep(random.uniform(self.MIN_DELAY, self.MAX_DELAY))

    @retry(
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=1, min=2, max=10),
        retry=retry_if_exception_type(requests.RequestException),
    )
    def _fetch(self, url: str) -> Optional[str]:
        """Fetch URL with retry logic and header rotation."""
        self._rotate_headers()
        try:
            resp = self.session.get(url, timeout=15)
            resp.raise_for_status()
            return resp.text
        except requests.HTTPError as e:
            if e.response.status_code == 403:
                logger.warning(f"[{self.SITE_NAME}] 403 on {url} — trying with playwright")
                if self.use_playwright:
                    return self._fetch_playwright(url)
            raise

    def _fetch_playwright(self, url: str) -> Optional[str]:
        """Fallback: fetch with Playwright for JS-rendered pages."""
        try:
            from playwright.sync_api import sync_playwright
            with sync_playwright() as p:
                browser = p.chromium.launch(headless=True)
                context = browser.new_context(
                    user_agent=ua.random,
                    locale='fr-FR',
                )
                page = context.new_page()
                page.goto(url, wait_until='networkidle', timeout=30000)
                html = page.content()
                browser.close()
                return html
        except Exception as e:
            logger.error(f"[{self.SITE_NAME}] Playwright error: {e}")
            return None

    def _parse(self, html: str) -> BeautifulSoup:
        return BeautifulSoup(html, 'lxml')

    # ── Helpers ──────────────────────────────────────────────────────────────

    def _extract_percent(self, text: str) -> Optional[int]:
        """Extract -XX% discount from text."""
        match = re.search(r'[-−]?\s*(\d{1,3})\s*%', text)
        if match:
            return int(match.group(1))
        return None

    def _extract_price(self, text: str) -> Optional[float]:
        """Extract price like 12,99€ or €12.99 from text."""
        text = text.strip().replace('\xa0', ' ')
        match = re.search(r'(\d+[.,]\d{1,2})\s*€|€\s*(\d+[.,]\d{1,2})', text)
        if match:
            raw = match.group(1) or match.group(2)
            return float(raw.replace(',', '.'))
        # Integer price
        match = re.search(r'(\d+)\s*€', text)
        if match:
            return float(match.group(1))
        return None

    def _clean_text(self, text: str) -> str:
        """Clean whitespace from text."""
        return re.sub(r'\s+', ' ', text).strip()

    def _extract_code(self, text: str) -> Optional[str]:
        """Extract promo code (usually uppercase alphanumeric)."""
        match = re.search(r'\b([A-Z0-9]{4,20})\b', text)
        if match:
            return match.group(1)
        return None

    @abstractmethod
    def scrape(self) -> List[ScrapedDeal]:
        """Main scraping method — must be implemented by subclasses."""
        pass

    def run(self) -> List[ScrapedDeal]:
        """Public entry point with error handling."""
        logger.info(f"[{self.SITE_NAME}] Starting scrape...")
        try:
            deals = self.scrape()
            logger.success(f"[{self.SITE_NAME}] Found {len(deals)} deals")
            return deals
        except Exception as e:
            logger.error(f"[{self.SITE_NAME}] Fatal error: {e}")
            return []
