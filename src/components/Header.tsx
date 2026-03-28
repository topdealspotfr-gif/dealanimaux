'use client';

import Link from 'next/link';
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';

const CATEGORIES = [
  { href: '/', label: '🏠 Tous', id: 'tous' },
  { href: '/chien', label: '🐕 Chiens', id: 'chien' },
  { href: '/chat', label: '🐈 Chats', id: 'chat' },
  { href: '/codes-promo', label: '🎫 Codes promo', id: 'promo' },
  { href: '/trending', label: '🔥 Trending', id: 'trending' },
];

export default function Header() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-gray-100 shadow-sm">
      <div className="max-w-6xl mx-auto px-4">
        {/* Top row */}
        <div className="flex items-center justify-between h-14">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 font-extrabold text-xl text-orange-500">
            <span className="text-2xl">🐾</span>
            <span>Deal<span className="text-gray-900">Animaux</span></span>
          </Link>

          {/* Search (desktop) */}
          <div className="hidden md:flex flex-1 max-w-md mx-6">
            <div className="relative w-full">
              <input
                type="search"
                placeholder="Chercher un bon plan..."
                className="w-full pl-4 pr-10 py-2 rounded-full border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-400 text-sm"
              />
              <span className="absolute right-3 top-2.5 text-gray-400">🔍</span>
            </div>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="hidden md:flex items-center gap-1 text-sm font-medium text-gray-600 hover:text-orange-500 transition-colors"
            >
              ⚙️ Admin
            </Link>
            {/* Mobile menu toggle */}
            <button
              className="md:hidden p-2 rounded-lg text-gray-500 hover:bg-gray-100"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Menu"
            >
              {menuOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>

        {/* Category nav */}
        <nav className="hidden md:flex items-center gap-1 pb-2 overflow-x-auto scrollbar-hide">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.id}
              href={cat.href}
              className={clsx(
                'whitespace-nowrap px-4 py-1.5 rounded-full text-sm font-medium transition-all',
                pathname === cat.href
                  ? 'bg-orange-500 text-white'
                  : 'text-gray-600 hover:bg-orange-50 hover:text-orange-600'
              )}
            >
              {cat.label}
            </Link>
          ))}
        </nav>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="md:hidden bg-white border-t border-gray-100 px-4 py-3">
          <input
            type="search"
            placeholder="Chercher un bon plan..."
            className="w-full pl-4 pr-10 py-2 rounded-full border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-400 text-sm mb-3"
          />
          <nav className="flex flex-col gap-1">
            {CATEGORIES.map((cat) => (
              <Link
                key={cat.id}
                href={cat.href}
                className={clsx(
                  'px-4 py-2.5 rounded-xl text-sm font-medium transition-all',
                  pathname === cat.href
                    ? 'bg-orange-500 text-white'
                    : 'text-gray-700 hover:bg-orange-50'
                )}
                onClick={() => setMenuOpen(false)}
              >
                {cat.label}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
