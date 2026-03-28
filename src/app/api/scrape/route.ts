import { NextRequest, NextResponse } from 'next/server';

/**
 * POST /api/scrape
 *
 * Triggers the Python scraper via an external process OR
 * fires the Firebase Function scraping trigger.
 *
 * In production, this is triggered by Firebase Functions cron.
 * This endpoint allows manual triggering from the admin panel.
 */
export async function POST(req: NextRequest) {
  const apiKey = req.headers.get('x-api-key');
  if (apiKey !== process.env.API_SECRET_KEY) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Option A: trigger Firebase Function via HTTP call
  const functionUrl = process.env.SCRAPER_FUNCTION_URL;
  if (functionUrl) {
    try {
      const res = await fetch(functionUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.API_SECRET_KEY}`,
        },
        body: JSON.stringify({ trigger: 'manual' }),
      });
      const data = await res.json();
      return NextResponse.json({
        success: true,
        message: `Scraping triggered via Cloud Function`,
        data,
      });
    } catch (err) {
      return NextResponse.json({ error: String(err) }, { status: 500 });
    }
  }

  // Option B: return instructions for manual Python execution
  return NextResponse.json({
    success: true,
    message: 'Scraper not configured as Cloud Function. Run: cd scraper && python main.py',
    manual: true,
  });
}
