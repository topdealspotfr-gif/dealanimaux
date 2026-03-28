from typing import List
from loguru import logger
from .base import BaseScraper, ScrapedDeal


class AuberdogScraper(BaseScraper):
    SITE_NAME = 'Auberdog'
    BASE_URL = 'https://www.auberdog.com'
    CATEGORY = 'chien'

    URLS = [
        'https://www.auberdog.com/bons-plans',
        'https://www.auberdog.com/promotions',
    ]

    def scrape(self) -> List[ScrapedDeal]:
        deals = []
        for url in self.URLS:
            html = self._fetch(url)
            if not html:
                continue
            soup = self._parse(html)
            deals.extend(self._parse_page(soup, url))
            self._sleep()
        return deals

    def _parse_page(self, soup, source_url: str) -> List[ScrapedDeal]:
        results = []
        for item in soup.select('.product, .deal, .card, article, [class*="product"], [class*="deal"]'):
            try:
                title_el = item.select_one('h2, h3, .title, .name, [class*="title"]')
                if not title_el:
                    continue
                title = self._clean_text(title_el.get_text())
                if not title or len(title) < 5:
                    continue

                code_el = item.select_one('[class*="code"], code')
                promo_code = None
                if code_el:
                    raw = self._clean_text(code_el.get_text()).upper()
                    if 3 <= len(raw) <= 20:
                        promo_code = raw

                price_el = item.select_one('.price, [class*="price"], .prix')
                price = self._extract_price(price_el.get_text()) if price_el else None

                old_price_el = item.select_one('.old-price, [class*="original"], [class*="before"], s')
                original_price = self._extract_price(old_price_el.get_text()) if old_price_el else None

                discount_percent = None
                discount_el = item.select_one('[class*="percent"], [class*="discount"]')
                if discount_el:
                    discount_percent = self._extract_percent(discount_el.get_text())
                elif price and original_price and original_price > price:
                    discount_percent = int(((original_price - price) / original_price) * 100)

                link_el = item.select_one('a[href]')
                deal_url = source_url
                if link_el:
                    href = link_el.get('href', '')
                    deal_url = href if href.startswith('http') else f"{self.BASE_URL}{href}"

                img_el = item.select_one('img')
                image_url = None
                if img_el:
                    image_url = img_el.get('src') or img_el.get('data-src')

                if not promo_code and not discount_percent:
                    continue

                results.append(ScrapedDeal(
                    site_name=self.SITE_NAME,
                    title=title,
                    url=deal_url,
                    category=self.CATEGORY,
                    promo_code=promo_code,
                    discount_percent=discount_percent,
                    price=price,
                    is_verified=bool(promo_code),
                    image_url=image_url,
                ))
            except Exception as e:
                logger.warning(f"[{self.SITE_NAME}] Parse error: {e}")
        return results
