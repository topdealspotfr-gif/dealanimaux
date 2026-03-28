from typing import List
from loguru import logger
from .base import BaseScraper, ScrapedDeal


class GrouponScraper(BaseScraper):
    SITE_NAME = 'Groupon'
    BASE_URL = 'https://www.groupon.fr'
    CATEGORY = 'tous'

    URLS = [
        'https://www.groupon.fr/browse/animaux',
        'https://www.groupon.fr/coupons/animaux',
    ]

    def scrape(self) -> List[ScrapedDeal]:
        deals = []
        for url in self.URLS:
            # Groupon requires JS — use Playwright
            html = self._fetch_playwright(url) or self._fetch(url)
            if not html:
                continue
            soup = self._parse(html)
            deals.extend(self._parse_page(soup, url))
            self._sleep()
        return deals

    def _parse_page(self, soup, source_url: str) -> List[ScrapedDeal]:
        results = []
        for item in soup.select('[class*="DealCard"], [class*="deal-card"], .deal, [data-bhttps]'):
            try:
                title_el = item.select_one('h2, h3, [class*="title"], [class*="Title"]')
                if not title_el:
                    continue
                title = self._clean_text(title_el.get_text())
                if not title:
                    continue

                # Groupon shows original price crossed out
                price_el = item.select_one('[class*="price"], [class*="Price"]')
                price = self._extract_price(price_el.get_text()) if price_el else None

                original_el = item.select_one('[class*="original"], [class*="was"], s, del, strike')
                original_price = self._extract_price(original_el.get_text()) if original_el else None

                discount_el = item.select_one('[class*="discount"], [class*="percent"], [class*="savings"]')
                discount_percent = None
                if discount_el:
                    discount_percent = self._extract_percent(discount_el.get_text())
                elif price and original_price and original_price > price:
                    discount_percent = int(((original_price - price) / original_price) * 100)

                if not discount_percent or discount_percent < 10:
                    continue

                link_el = item.select_one('a[href]')
                deal_url = source_url
                if link_el:
                    href = link_el.get('href', '')
                    deal_url = href if href.startswith('http') else f"{self.BASE_URL}{href}"

                img_el = item.select_one('img[src], img[data-src], img[data-lazy-src]')
                image_url = None
                if img_el:
                    image_url = (img_el.get('src') or img_el.get('data-src')
                                 or img_el.get('data-lazy-src'))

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
