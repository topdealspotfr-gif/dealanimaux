"""
Deduplication utility.
Uses SHA1 hash of (site_name + title + url) to detect duplicates.
Can operate in-memory or via existing Firestore hashes.
"""

import hashlib
from typing import List, Set
from loguru import logger
from ..scrapers.base import ScrapedDeal


class Deduplicator:
    def __init__(self, existing_hashes: Set[str] | None = None):
        self._seen: Set[str] = existing_hashes or set()
        self._dupes = 0

    def filter(self, deals: List[ScrapedDeal]) -> List[ScrapedDeal]:
        """Return only unique deals (not seen before)."""
        unique = []
        for deal in deals:
            if deal.raw_hash in self._seen:
                self._dupes += 1
                continue
            self._seen.add(deal.raw_hash)
            unique.append(deal)

        logger.info(f"[Dedup] {len(unique)} unique / {self._dupes} duplicates removed")
        return unique

    @property
    def stats(self):
        return {'total_seen': len(self._seen), 'duplicates_removed': self._dupes}
