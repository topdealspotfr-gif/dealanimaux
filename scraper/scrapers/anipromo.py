from typing import List
from loguru import logger
from .base import BaseScraper, ScrapedDeal


class AnipromoScraper(BaseScraper):
    SITE_NAME = 'Anipromo'
    BASE_URL = 'https://www.anipromo.fr'
    CATEGORY = 'tous'

    URLS = [
        'https://www.anipromo.fr',
        'https://www.anipromo.fr/promotions',
        'https://www.anipromo.fr/codes-promo',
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

        # Try multiple selectors
        for sel in ['.promo-card', '.deal-item', '.coupon', 'article', '.product']:
            items = soup.select(sel)
            if not items:
                continue

            for item in items:
                try:
                    title_el = item.select_one('h2, h3, .title, [class*="title"], .name')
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

                    discount_el = item.select_one('[class*="percent"], [class*="discount"], [class*="promo"]')
                    discount_percent = None
                    if discount_el:
                        discount_percent = self._extract_percent(discount_el.get_text())
                    if not discount_percent:
                        discount_percent = self._extract_percent(title)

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
                        is_verified=bool(promo_code),
                        image_url=image_url,
                    ))
                except Exception as e:
                    logger.warning(f"[{self.SITE_NAME}] Parse error: {e}")

            if results:
                break  # Found results with this selector, stop

        return results
