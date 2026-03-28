import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

admin.initializeApp();

// Re-export all cron functions
export { rssImportCron, rssImportHttp } from './rss';
export { scrapingCron, scrapingHttp } from './scraping';
export { autopostCron } from './autopost';
