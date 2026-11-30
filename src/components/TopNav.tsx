import React, { useState } from 'react';
import { Menu, Moon, Sun, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useLanguage } from '../context/LanguageContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type { LanguageCode, UserProfile } from '../types/template.ts';

export type AppRoute =
  | '/'
  | '/about'
  | '/catalogue'
  | '/login'
  | '/register'
  | '/dashboard'
  | '/apply'
  | '/physical-form'
  | '/profile'
  | '/help'
  | '/admin';

interface TopNavProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function TopNav({ currentPath, onNavigate }: TopNavProps) {
  const { language, setLanguage, t } = useLanguage();
  const { user, setUserDirect, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLink = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    setMobileOpen(false);
    onNavigate(path);
  };

  const handleLanguageChange = async (nextLang: LanguageCode) => {
    setLanguage(nextLang);
    if (user) {
      try {
        const res = await apiFetch<{ user: UserProfile }>('/api/auth/profile', {
          method: 'PUT',
          body: JSON.stringify({ preferredLanguage: nextLang }),
        });
        setUserDirect(res.user);
      } catch {
        // Keep persisted localStorage language even if background sync fails
      }
    }
  };

  const langOptions: { code: LanguageCode; label: string }[] = [
    { code: 'en', label: 'EN' },
    { code: 'hi', label: 'हिन्दी' },
    { code: 'mr', label: 'मराठी' },
  ];

  const navLinkClass = (isActive: boolean) =>
    `px-2 py-1 rounded whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-neutral-800 ${
      isActive ? 'text-blue-700 dark:text-white font-semibold underline underline-offset-4' : ''
    }`;

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Left: Brand */}
        <a
          href="/"
          onClick={(e) => handleLink(e, '/')}
          className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          FormBandhu
        </a>

        {/* Center: Primary Links including Dashboard in the same row */}
        <nav
          className="hidden lg:flex items-center gap-3 text-sm font-medium text-slate-600 dark:text-neutral-300"
          aria-label="Primary navigation"
        >
          <a
            href="/catalogue"
            onClick={(e) => handleLink(e, '/catalogue')}
            className={navLinkClass(currentPath.startsWith('/catalogue'))}
          >
            {t.nav.catalogue}
          </a>

          {user && (
            <a
              href="/dashboard"
              onClick={(e) => handleLink(e, '/dashboard')}
              className={navLinkClass(
                currentPath.startsWith('/dashboard') || currentPath.startsWith('/apply'),
              )}
            >
              {t.nav.dashboard}
            </a>
          )}

          <a
            href="/physical-form"
            onClick={(e) => handleLink(e, '/physical-form')}
            className={navLinkClass(currentPath.startsWith('/physical-form'))}
          >
            {t.nav.physicalForm}
          </a>

          <a
            href="/help"
            onClick={(e) => handleLink(e, '/help')}
            className={navLinkClass(currentPath.startsWith('/help'))}
          >
            {t.nav.help}
          </a>
        </nav>

        {/* Right: Theme, Language, Profile & Privacy (top right), Admin (only if role === 'admin'), Auth CTA */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <div
            className="hidden sm:inline-flex items-center p-0.5 bg-slate-50 border border-slate-200 rounded"
            role="group"
            aria-label={t.common.languageLabel}
          >
            {langOptions.map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => handleLanguageChange(opt.code)}
                className={`px-2 py-1 text-xs font-medium rounded whitespace-nowrap ${
                  language === opt.code
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-neutral-200 bg-slate-50 border border-slate-200 rounded hover:bg-slate-100 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
            aria-label={theme === 'dark' ? t.common.switchToLight : t.common.switchToDark}
            title={theme === 'dark' ? t.common.switchToLight : t.common.switchToDark}
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span className="hidden xl:inline">
              {theme === 'dark' ? t.common.lightMode : t.common.darkMode}
            </span>
          </button>

          {user ? (
            <>
              <button
                type="button"
                onClick={() => onNavigate('/profile')}
                className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded whitespace-nowrap ${
                  currentPath.startsWith('/profile')
                    ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-neutral-800 dark:text-white dark:border-neutral-600'
                    : 'bg-white text-slate-700 dark:text-neutral-200 border-slate-300 hover:bg-slate-50 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>{t.nav.profile}</span>
              </button>

              {user.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => onNavigate('/admin')}
                  className={`hidden sm:inline-flex items-center px-3 py-1.5 text-xs font-medium border rounded whitespace-nowrap ${
                    currentPath.startsWith('/admin')
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                  }`}
                >
                  {t.nav.admin}
                </button>
              )}

              <button
                type="button"
                onClick={async () => {
                  await logout();
                  onNavigate('/');
                }}
                className="hidden sm:inline-flex items-center px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-neutral-200 border border-slate-300 rounded hover:bg-slate-50 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
              >
                {t.nav.signOut}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="hidden sm:inline-flex items-center px-4 py-1.5 text-sm font-medium text-white bg-blue-700 rounded hover:bg-blue-800 whitespace-nowrap"
            >
              {t.nav.signIn}
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden p-2 text-slate-700 dark:text-neutral-200 border border-slate-200 rounded hover:bg-slate-50"
            aria-label={mobileOpen ? t.common.closeMenu : t.common.openMenu}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <nav
          className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2.5 text-sm"
          aria-label="Mobile navigation"
        >
          <div className="flex items-center gap-1.5 pb-2 border-b border-slate-200">
            {langOptions.map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => handleLanguageChange(opt.code)}
                className={`px-2.5 py-1 text-xs font-medium rounded ${
                  language === opt.code
                    ? 'bg-blue-700 text-white'
                    : 'bg-slate-100 text-slate-700 dark:text-neutral-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <a href="/catalogue" onClick={(e) => handleLink(e, '/catalogue')} className="block py-1.5 text-slate-800 dark:text-neutral-200 hover:text-slate-900 dark:hover:text-white font-medium">
            {t.nav.catalogue}
          </a>
          {user && (
            <a href="/dashboard" onClick={(e) => handleLink(e, '/dashboard')} className="block py-1.5 text-slate-800 dark:text-neutral-200 hover:text-slate-900 dark:hover:text-white font-medium">
              {t.nav.dashboard}
            </a>
          )}
          <a href="/physical-form" onClick={(e) => handleLink(e, '/physical-form')} className="block py-1.5 text-slate-800 dark:text-neutral-200 hover:text-slate-900 dark:hover:text-white font-medium">
            {t.nav.physicalForm}
          </a>
          <a href="/help" onClick={(e) => handleLink(e, '/help')} className="block py-1.5 text-slate-800 dark:text-neutral-200 hover:text-slate-900 dark:hover:text-white font-medium">
            {t.nav.help}
          </a>
          {user ? (
            <>
              <a href="/profile" onClick={(e) => handleLink(e, '/profile')} className="block py-1.5 text-slate-800 dark:text-neutral-200 hover:text-slate-900 dark:hover:text-white font-medium">
                {t.nav.profile}
              </a>
              {user.role === 'admin' && (
                <a href="/admin" onClick={(e) => handleLink(e, '/admin')} className="block py-1.5 text-blue-700 dark:text-blue-400 font-semibold">
                  {t.nav.admin}
                </a>
              )}
              <button
                type="button"
                onClick={async () => {
                  setMobileOpen(false);
                  await logout();
                  onNavigate('/');
                }}
                className="block w-full text-left py-1.5 text-red-700 dark:text-red-400 font-medium"
              >
                {t.nav.signOut}
              </button>
            </>
          ) : (
            <a href="/login" onClick={(e) => handleLink(e, '/login')} className="block py-1.5 text-blue-700 dark:text-blue-400 font-semibold">
              {t.nav.signIn}
            </a>
          )}
        </nav>
      )}
    </header>
  );
}
