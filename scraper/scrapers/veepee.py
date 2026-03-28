from typing import List
from loguru import logger
from .base import BaseScraper, ScrapedDeal


class VeepeeScraper(BaseScraper):
    SITE_NAME = 'Veepee'
    BASE_URL = 'https://www.veepee.fr'
    CATEGORY = 'tous'

    URLS = [
        'https://www.veepee.fr/e/animaux',
        'https://www.veepee.fr/us/search/animaux',
    ]

    def scrape(self) -> List[ScrapedDeal]:
        deals = []
        for url in self.URLS:
            # Veepee is fully JS-rendered
            html = self._fetch_playwright(url) or self._fetch(url)
            if not html:
                continue
            soup = self._parse(html)
            deals.extend(self._parse_page(soup, url))
            self._sleep()
        return deals

    def _parse_page(self, soup, source_url: str) -> List[ScrapedDeal]:
        results = []

        # Veepee uses React — selectors may vary, try multiple
        selectors = [
            '[class*="SaleCard"]', '[class*="sale-card"]',
            '[class*="ProductCard"]', '.sale', '[data-testid*="sale"]',
        ]

        items = []
        for sel in selectors:
            items = soup.select(sel)
            if items:
                break

        for item in items:
            try:
                title_el = item.select_one('h2, h3, [class*="brand"], [class*="name"], [class*="title"]')
                if not title_el:
                    continue
                title = self._clean_text(title_el.get_text())
                if not title:
                    continue

                discount_el = item.select_one('[class*="discount"], [class*="percent"], [class*="reduction"]')
                discount_percent = None
                if discount_el:
                    discount_percent = self._extract_percent(discount_el.get_text())

                if not discount_percent or discount_percent < 15:
                    continue

                link_el = item.select_one('a[href]')
                deal_url = source_url
                if link_el:
                    href = link_el.get('href', '')
                    deal_url = href if href.startswith('http') else f"{self.BASE_URL}{href}"

                img_el = item.select_one('img[src], img[data-src]')
                image_url = None
                if img_el:
                    image_url = img_el.get('src') or img_el.get('data-src')

                results.append(ScrapedDeal(
                    site_name=self.SITE_NAME,
                    title=title,
                    url=deal_url,
                    category=self.CATEGORY,
                    discount_percent=discount_percent,
                    is_verified=True,  # Veepee deals are curated
                    image_url=image_url,
                ))
            except Exception as e:
                logger.warning(f"[{self.SITE_NAME}] Parse error: {e}")

        return results
