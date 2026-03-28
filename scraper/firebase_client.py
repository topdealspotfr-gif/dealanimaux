"""
Firebase client for the Python scraper.
Writes scraped deals to Firestore `scrapedDeals` collection.
"""

import os
from typing import List, Set, Optional
from loguru import logger

try:
    import firebase_admin
    from firebase_admin import credentials, firestore
    FIREBASE_AVAILABLE = True
except ImportError:
    FIREBASE_AVAILABLE = False
    logger.warning("firebase_admin not available — Firebase upload disabled")

from scrapers.base import ScrapedDeal


def _init_firebase() -> Optional[object]:
    """Initialize Firebase Admin SDK."""
    if not FIREBASE_AVAILABLE:
        return None

    if firebase_admin._apps:
        return firestore.client()

    service_account_path = os.getenv('FIREBASE_SERVICE_ACCOUNT_PATH')
    service_account_json = os.getenv('FIREBASE_SERVICE_ACCOUNT_KEY')

    if service_account_path and os.path.exists(service_account_path):
        cred = credentials.Certificate(service_account_path)
    elif service_account_json:
        import json
        cred = credentials.Certificate(json.loads(service_account_json))
    else:
        logger.warning("No Firebase credentials found. Using application default.")
        cred = credentials.ApplicationDefault()

    firebase_admin.initialize_app(cred)
    return firestore.client()


def get_existing_hashes(db) -> Set[str]:
    """Fetch existing rawHash values to avoid re-inserting duplicates."""
    hashes = set()
    try:
        docs = db.collection('scrapedDeals').select(['rawHash']).stream()
        for doc in docs:
            h = doc.to_dict().get('rawHash')
            if h:
                hashes.add(h)
        logger.info(f"[Firebase] Loaded {len(hashes)} existing hashes")
    except Exception as e:
        logger.error(f"[Firebase] Failed to load hashes: {e}")
    return hashes


def upload_deals(deals: List[ScrapedDeal]) -> dict:
    """Upload scraped deals to Firestore with deduplication."""
    db = _init_firebase()
    if not db:
        logger.warning("[Firebase] Skipping upload — no DB connection")
        return {'uploaded': 0, 'skipped': 0, 'errors': 0}

    # Load existing hashes for deduplication
    existing_hashes = get_existing_hashes(db)

    stats = {'uploaded': 0, 'skipped': 0, 'errors': 0}
    batch = db.batch()
    batch_count = 0
    BATCH_SIZE = 400  # Firestore limit is 500

    for deal in deals:
        if deal.raw_hash in existing_hashes:
            stats['skipped'] += 1
            continue

        try:
            ref = db.collection('scrapedDeals').document()
            data = deal.to_firestore()
            data['scrapedAt'] = firestore.SERVER_TIMESTAMP
            batch.set(ref, data)
            existing_hashes.add(deal.raw_hash)
            batch_count += 1
            stats['uploaded'] += 1

            # Commit when batch is full
            if batch_count >= BATCH_SIZE:
                batch.commit()
                batch = db.batch()
                batch_count = 0
                logger.info(f"[Firebase] Committed batch of {BATCH_SIZE}")

        except Exception as e:
            logger.error(f"[Firebase] Error adding deal '{deal.title}': {e}")
            stats['errors'] += 1

    # Commit remaining
    if batch_count > 0:
        batch.commit()

    logger.success(f"[Firebase] Upload complete: {stats}")
    return stats
