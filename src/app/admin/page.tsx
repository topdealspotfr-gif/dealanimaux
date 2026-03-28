'use client';

import { useState, useEffect } from 'react';
import { ScrapedDeal, Deal } from '@/types';

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<'scraped' | 'deals' | 'rss' | 'social'>('scraped');
  const [scrapedDeals, setScrapedDeals] = useState<ScrapedDeal[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (activeTab === 'scraped') loadScrapedDeals();
  }, [activeTab]);

  async function loadScrapedDeals() {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/scraped-deals');
      const data = await res.json();
      setScrapedDeals(data.items ?? []);
    } finally {
      setLoading(false);
    }
  }

  async function triggerRss() {
    setLoading(true);
    setMessage('');
    try {
      const res = await fetch('/api/rss', { method: 'POST' });
      const data = await res.json();
      setMessage(`✅ RSS importé: ${data.imported} nouveaux deals`);
    } catch (err) {
      setMessage(`❌ Erreur: ${err}`);
    } finally {
      setLoading(false);
    }
  }

  async function triggerScraping() {
    setLoading(true);
    setMessage('');
    try {
      const secret = prompt('Clé API admin:');
      if (!secret) return;
      const res = await fetch('/api/scrape', {
        method: 'POST',
        headers: { 'X-Api-Key': secret },
      });
      const data = await res.json();
      setMessage(`✅ Scraping déclenché: ${data.message}`);
    } catch (err) {
      setMessage(`❌ Erreur: ${err}`);
    } finally {
      setLoading(false);
    }
  }

  async function promoteDeal(scrapedDeal: ScrapedDeal) {
    try {
      const res = await fetch('/api/admin/promote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scrapedDealId: scrapedDeal.id }),
      });
      const data = await res.json();
      if (data.success) {
        setMessage(`✅ Deal publié: ${data.dealId}`);
        loadScrapedDeals();
      }
    } catch (err) {
      setMessage(`❌ Erreur: ${err}`);
    }
  }

  const TABS = [
    { id: 'scraped', label: '🕸 Scraped Deals' },
    { id: 'deals', label: '🏷 Live Deals' },
    { id: 'rss', label: '📡 RSS' },
    { id: 'social', label: '📱 Réseaux sociaux' },
  ] as const;

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">⚙️ Administration</h1>
        <div className="flex gap-2">
          <button
            onClick={triggerRss}
            disabled={loading}
            className="bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium px-4 py-2 rounded-lg disabled:opacity-50"
          >
            📡 Import RSS
          </button>
          <button
            onClick={triggerScraping}
            disabled={loading}
            className="bg-purple-500 hover:bg-purple-600 text-white text-sm font-medium px-4 py-2 rounded-lg disabled:opacity-50"
          >
            🕸 Scraping
          </button>
        </div>
      </div>

      {message && (
        <div className="mb-4 p-3 bg-gray-50 border border-gray-200 rounded-lg text-sm">{message}</div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b border-gray-200">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.id
                ? 'border-orange-500 text-orange-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Scraped Deals tab */}
      {activeTab === 'scraped' && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-gray-500">{scrapedDeals.length} deals scrapés en attente</p>
            <button onClick={loadScrapedDeals} className="text-sm text-orange-500 hover:underline">
              Rafraîchir
            </button>
          </div>

          {loading ? (
            <div className="text-center py-8 text-gray-400">Chargement...</div>
          ) : (
            <div className="space-y-3">
              {scrapedDeals.map((deal) => (
                <div key={deal.id} className="bg-white rounded-xl border border-gray-100 p-4 flex items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full font-medium">
                        {deal.siteName}
                      </span>
                      {deal.promoCode && (
                        <span className="text-xs bg-orange-100 text-orange-600 px-2 py-0.5 rounded-full font-mono font-bold">
                          {deal.promoCode}
                        </span>
                      )}
                      {deal.discountPercent && (
                        <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-bold">
                          -{deal.discountPercent}%
                        </span>
                      )}
                    </div>
                    <p className="font-medium text-gray-900 text-sm">{deal.title}</p>
                    <a
                      href={deal.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-blue-500 hover:underline truncate block"
                    >
                      {deal.url}
                    </a>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {deal.importedAsDealId ? (
                      <span className="text-xs text-green-600 font-medium">✓ Publié</span>
                    ) : (
                      <button
                        onClick={() => promoteDeal(deal)}
                        className="bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg"
                      >
                        Publier →
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'rss' && (
        <div className="bg-white rounded-xl border border-gray-100 p-6">
          <h2 className="font-semibold mb-4">Flux RSS configurés</h2>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div>
                <p className="font-medium text-sm">CamelCamelCamel Animalerie</p>
                <p className="text-xs text-gray-500 font-mono">
                  fr.camelcamelcamel.com/top_drops/feed?bn=animalerie
                </p>
              </div>
              <span className="text-xs bg-green-100 text-green-600 px-2 py-1 rounded-full">Actif</span>
            </div>
          </div>
          <button
            onClick={triggerRss}
            disabled={loading}
            className="mt-4 w-full bg-blue-500 hover:bg-blue-600 text-white font-medium py-2 rounded-lg disabled:opacity-50"
          >
            {loading ? 'Import en cours...' : '📡 Lancer import RSS'}
          </button>
        </div>
      )}

      {activeTab === 'social' && (
        <div className="bg-white rounded-xl border border-gray-100 p-6">
          <h2 className="font-semibold mb-4">Autopost réseaux sociaux</h2>
          <p className="text-sm text-gray-600 mb-4">
            Configurez le webhook Make.com pour publier automatiquement sur TikTok, Instagram,
            Pinterest, Facebook et Twitter/X.
          </p>
          <div className="bg-gray-50 rounded-lg p-4 font-mono text-xs text-gray-600">
            <p>MAKE_WEBHOOK_URL=https://hook.eu1.make.com/your_webhook</p>
            <p>MAKE_WEBHOOK_SECRET=your_secret</p>
          </div>
          <div className="mt-4 grid grid-cols-5 gap-2">
            {['TikTok', 'Instagram', 'Pinterest', 'Facebook', 'Twitter'].map((net) => (
              <div key={net} className="text-center p-3 bg-gray-50 rounded-lg text-sm font-medium text-gray-600">
                {net}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
