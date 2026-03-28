from typing import List
from loguru import logger
from .base import BaseScraper, ScrapedDeal


class ReducfrScraper(BaseScraper):
    SITE_NAME = 'Reduc.fr'
    BASE_URL = 'https://www.reduc.fr'
    CATEGORY = 'tous'

    URLS = [
        'https://www.reduc.fr/bons-de-reduction/animaux',
        'https://www.reduc.fr/codes-promo/animaux',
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
        for item in soup.select('.coupon, .reduction, [class*="coupon"], [class*="offer"]'):
            try:
                title_el = item.select_one('h2, h3, .title, [class*="title"]')
                if not title_el:
                    continue
                title = self._clean_text(title_el.get_text())
                if not title:
                    continue

                code_el = item.select_one('[class*="code"], code, .promo-code, .coupon-code')
                promo_code = None
                if code_el:
                    raw = self._clean_text(code_el.get_text()).upper()
                    if 3 <= len(raw) <= 20 and raw.isalnum():
                        promo_code = raw

                discount_percent = self._extract_percent(
                    item.select_one('[class*="percent"], [class*="reduction"]').get_text()
                    if item.select_one('[class*="percent"], [class*="reduction"]') else title
                )

                expires_at = None
                expiry_el = item.select_one('[class*="expir"], [class*="valid"], .date')
                if expiry_el:
                    expires_at = self._clean_text(expiry_el.get_text())

                link_el = item.select_one('a[href]')
                deal_url = source_url
                if link_el:
                    href = link_el.get('href', '')
                    deal_url = href if href.startswith('http') else f"{self.BASE_URL}{href}"

                if not promo_code and not discount_percent:
                    continue

                results.append(ScrapedDeal(
                    site_name=self.SITE_NAME,
                    title=title,
                    url=deal_url,
                    category=self.CATEGORY,
                    promo_code=promo_code,
                    discount_percent=discount_percent,
                    expires_at=expires_at,
                    is_verified=bool(promo_code),
                ))
            except Exception as e:
                logger.warning(f"[{self.SITE_NAME}] Parse error: {e}")
        return results
