"""
Ma-Reduc scraper — primary target
URL: https://www.ma-reduc.com/reductions-pour-Pourchienetchat.php
"""
from typing import List
from loguru import logger
from .base import BaseScraper, ScrapedDeal


class MareducScraper(BaseScraper):
    SITE_NAME = 'Ma-Reduc'
    BASE_URL = 'https://www.ma-reduc.com'
    CATEGORY = 'tous'

    URLS = [
        'https://www.ma-reduc.com/reductions-pour-Pourchienetchat.php',
        'https://www.ma-reduc.com/reductions-pour-Animalis.php',
        'https://www.ma-reduc.com/reductions-pour-Zooplus.php',
    ]

    def scrape(self) -> List[ScrapedDeal]:
        deals = []
        for url in self.URLS:
            html = self._fetch(url)
            if not html:
                continue
            soup = self._parse(html)
            deals.extend(self._parse_ma_reduc(soup, url))
            self._sleep()
        return deals

    def _parse_ma_reduc(self, soup, source_url: str) -> List[ScrapedDeal]:
        results = []

        # Ma-Reduc uses .couponInfo, .couponContent structure
        for item in soup.select('.coupon, .couponBox, [class*="coupon"], .offer-item'):
            try:
                # Title
                title_el = item.select_one('h2, h3, .couponTitle, .offer-title, [class*="title"]')
                if not title_el:
                    continue
                title = self._clean_text(title_el.get_text())
                if not title or len(title) < 5:
                    continue

                # Promo code
                code_el = item.select_one('.couponCode, [class*="code"], code, .promo-code')
                promo_code = None
                if code_el:
                    raw_code = self._clean_text(code_el.get_text()).upper()
                    if 3 <= len(raw_code) <= 25 and raw_code.replace(' ', '').isalnum():
                        promo_code = raw_code

                # Discount text
                discount_el = item.select_one('[class*="discount"], [class*="reduction"], .percent, .remise')
                discount_percent = None
                discount_text = ''
                if discount_el:
                    discount_text = discount_el.get_text()
                    discount_percent = self._extract_percent(discount_text)

                # Also try title for discount info
                if not discount_percent:
                    discount_percent = self._extract_percent(title)

                # Minimum purchase
                min_el = item.select_one('[class*="minimum"], [class*="min-order"], .conditions')
                min_purchase = None
                if min_el:
                    min_purchase = self._extract_price(min_el.get_text())

                # Expiry date
                expiry_el = item.select_one('[class*="expir"], [class*="valid"], .date-fin')
                expires_at = None
                if expiry_el:
                    expires_at = self._clean_text(expiry_el.get_text())

                # Verification status
                verified_el = item.select_one('[class*="verified"], [class*="valid"], .check')
                is_verified = verified_el is not None

                # Link
                link_el = item.select_one('a[href]')
                deal_url = source_url
                if link_el:
                    href = link_el.get('href', '')
                    if href.startswith('http'):
                        deal_url = href
                    elif href.startswith('/'):
                        deal_url = f"{self.BASE_URL}{href}"

                # Image
                img_el = item.select_one('img[src], img[data-src]')
                image_url = None
                if img_el:
                    image_url = img_el.get('src') or img_el.get('data-src')
                    if image_url and not image_url.startswith('http'):
                        image_url = f"{self.BASE_URL}{image_url}"

                # Only save if we have something meaningful
                if not promo_code and not discount_percent:
                    continue

                results.append(ScrapedDeal(
                    site_name=self.SITE_NAME,
                    title=title,
                    url=deal_url,
                    category=self.CATEGORY,
                    promo_code=promo_code,
                    discount_percent=discount_percent,
                    min_purchase=min_purchase,
                    expires_at=expires_at,
                    is_verified=is_verified,
                    image_url=image_url,
                ))

            except Exception as e:
                logger.warning(f"[{self.SITE_NAME}] Parse error: {e}")
                continue

        return results
