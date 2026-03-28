from typing import List
from loguru import logger
from .base import BaseScraper, ScrapedDeal


class BitibaScraper(BaseScraper):
    SITE_NAME = 'Bitiba'
    BASE_URL = 'https://www.bitiba.fr'
    CATEGORY = 'tous'

    URLS = [
        'https://www.bitiba.fr/shop/deals',
        'https://www.bitiba.fr/shop/promotions',
    ]

    def scrape(self) -> List[ScrapedDeal]:
        deals = []
        for url in self.URLS:
            html = self._fetch(url)
            if not html:
                # Bitiba uses JS — try Playwright
                html = self._fetch_playwright(url)
            if not html:
                continue
            soup = self._parse(html)
            deals.extend(self._parse_page(soup, url))
            self._sleep()
        return deals

    def _parse_page(self, soup, source_url: str) -> List[ScrapedDeal]:
        results = []
        selectors = [
            '.product-card', '.deal-card', '[class*="ProductCard"]',
            '[class*="product-item"]', '.item-card',
        ]
        items = []
        for sel in selectors:
            items = soup.select(sel)
            if items:
                break

        for item in items:
            try:
                title_el = item.select_one('h2, h3, [class*="name"], [class*="title"]')
                if not title_el:
                    continue
                title = self._clean_text(title_el.get_text())
                if not title:
                    continue

                price_el = item.select_one('[class*="price"], [class*="Price"]')
                price = self._extract_price(price_el.get_text()) if price_el else None

                old_price_el = item.select_one('[class*="old"], [class*="original"], s, del')
                original_price = self._extract_price(old_price_el.get_text()) if old_price_el else None

                discount_percent = None
                badge_el = item.select_one('[class*="badge"], [class*="discount"], [class*="percent"]')
                if badge_el:
                    discount_percent = self._extract_percent(badge_el.get_text())
                elif price and original_price and original_price > price:
                    discount_percent = int(((original_price - price) / original_price) * 100)

                if not discount_percent or discount_percent < 10:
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
                    price=price,
                    is_verified=False,
                    image_url=image_url,
                ))
            except Exception as e:
                logger.warning(f"[{self.SITE_NAME}] Parse error: {e}")
        return results
