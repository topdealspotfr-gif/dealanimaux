from typing import List, Optional
from loguru import logger
from .base import BaseScraper, ScrapedDeal


class AnimalisScraper(BaseScraper):
    SITE_NAME = 'Animalis'
    BASE_URL = 'https://www.animalis.com'
    CATEGORY = 'tous'

    URLS = [
        'https://www.animalis.com/promotions',
        'https://www.animalis.com/code-promo-animalis',
    ]

    def scrape(self) -> List[ScrapedDeal]:
        deals = []

        for url in self.URLS:
            html = self._fetch(url)
            if not html:
                continue

            soup = self._parse(html)
            deals.extend(self._parse_promo_page(soup, url))
            self._sleep()

        return deals

    def _parse_promo_page(self, soup, source_url: str) -> List[ScrapedDeal]:
        results = []

        # Promo codes section
        for item in soup.select('.coupon-item, .promo-item, [class*="code-promo"], [class*="promo-code"]'):
            try:
                title_el = item.select_one('h2, h3, .title, .name, [class*="title"]')
                if not title_el:
                    continue
                title = self._clean_text(title_el.get_text())
                if not title:
                    continue

                # Code
                code_el = item.select_one('[class*="code"], code, .coupon-code')
                promo_code = None
                if code_el:
                    promo_code = self._clean_text(code_el.get_text()).upper()
                    if len(promo_code) < 3 or len(promo_code) > 25:
                        promo_code = None

                # Discount
                discount_el = item.select_one('[class*="discount"], [class*="reduction"], [class*="percent"]')
                discount_percent = None
                if discount_el:
                    discount_percent = self._extract_percent(discount_el.get_text())

                # Expiry
                expiry_el = item.select_one('[class*="expire"], [class*="valid"], [class*="date"]')
                expires_at = self._clean_text(expiry_el.get_text()) if expiry_el else None

                # Link
                link_el = item.select_one('a[href]')
                deal_url = source_url
                if link_el:
                    href = link_el.get('href', '')
                    deal_url = href if href.startswith('http') else f"{self.BASE_URL}{href}"

                # Image
                img_el = item.select_one('img')
                image_url = img_el.get('src') or img_el.get('data-src') if img_el else None

                results.append(ScrapedDeal(
                    site_name=self.SITE_NAME,
                    title=title,
                    url=deal_url,
                    category=self.CATEGORY,
                    promo_code=promo_code,
                    discount_percent=discount_percent,
                    expires_at=expires_at,
                    is_verified=True,
                    image_url=image_url,
                ))
            except Exception as e:
                logger.warning(f"[{self.SITE_NAME}] Parse error: {e}")
                continue

        # Fallback: generic product cards with prices
        if not results:
            for card in soup.select('.product-card, .product-item, [class*="product"]'):
                try:
                    title_el = card.select_one('h2, h3, .product-name, [class*="name"]')
                    if not title_el:
                        continue
                    title = self._clean_text(title_el.get_text())

                    price_el = card.select_one('[class*="price"], .price, .prix')
                    price = self._extract_price(price_el.get_text()) if price_el else None

                    old_price_el = card.select_one('[class*="old-price"], [class*="original"], .before')
                    original_price = self._extract_price(old_price_el.get_text()) if old_price_el else None

                    discount_percent = None
                    if price and original_price and original_price > price:
                        discount_percent = int(((original_price - price) / original_price) * 100)

                    if not discount_percent or discount_percent < 10:
                        continue

                    link_el = card.select_one('a[href]')
                    deal_url = source_url
                    if link_el:
                        href = link_el.get('href', '')
                        deal_url = href if href.startswith('http') else f"{self.BASE_URL}{href}"

                    img_el = card.select_one('img')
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
                except Exception:
                    continue

        return results
