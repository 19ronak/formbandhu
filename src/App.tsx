import React, { useCallback, useEffect, useState } from 'react';
import { TopNav } from './components/TopNav.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { LanguageProvider, useLanguage } from './context/LanguageContext.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { apiFetch } from './lib/api.ts';
import { AboutAndArchitecturePage } from './pages/AboutAndArchitecturePage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { ApplicationWorkspacePage } from './pages/ApplicationWorkspacePage.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { CataloguePage } from './pages/CataloguePage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { HelpFaqPage } from './pages/HelpFaqPage.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { PhysicalFormPage } from './pages/PhysicalFormPage.tsx';
import { ProfileAndPrivacyPage } from './pages/ProfileAndPrivacyPage.tsx';
import type { ApplicationRecord } from './types/template.ts';

function AppShell() {
  const { user, loading: authLoading } = useAuth();
  const { t } = useLanguage();
  const [currentUrl, setCurrentUrl] = useState(
    () => window.location.pathname + window.location.search,
  );
  const [creatingMsg, setCreatingMsg] = useState<string | null>(null);

  useEffect(() => {
    const onPopState = () => {
      setCurrentUrl(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((path: string) => {
    if (path === currentUrl) return;
    window.history.pushState({}, '', path);
    setCurrentUrl(path);
    window.scrollTo({ top: 0 });
  }, [currentUrl]);

  const startApplicationFromTemplate = useCallback(
    async (templateId: string) => {
      setCreatingMsg(t.common.creatingWorkspace);
      try {
        const res = await apiFetch<{ application: ApplicationRecord }>('/api/applications', {
          method: 'POST',
          body: JSON.stringify({ templateId }),
        });
        navigate(`/apply/${res.application.id}`);
      } catch {
        navigate('/dashboard');
      } finally {
        setCreatingMsg(null);
      }
    },
    [navigate, t.common.creatingWorkspace],
  );

  const parsedUrl = new URL(currentUrl, window.location.origin);
  const pathname = parsedUrl.pathname;
  const nextTemplateParam = parsedUrl.searchParams.get('nextTemplate');

  const renderPage = () => {
    if (creatingMsg) {
      return (
        <div className="max-w-5xl mx-auto px-4 py-12 text-sm text-slate-600">{creatingMsg}</div>
      );
    }

    if (pathname === '/' || pathname === '') {
      return <LandingPage onNavigate={navigate} />;
    }
    if (pathname === '/about') {
      return <AboutAndArchitecturePage onNavigate={navigate} />;
    }
    if (pathname === '/catalogue') {
      return (
        <CataloguePage
          onNavigate={navigate}
          onStartTemplate={startApplicationFromTemplate}
        />
      );
    }
    if (pathname === '/physical-form') {
      return <PhysicalFormPage onNavigate={navigate} />;
    }
    if (pathname === '/help') {
      return <HelpFaqPage />;
    }
    if (pathname === '/login' || pathname === '/register') {
      return (
        <AuthPage
          initialMode={pathname === '/register' ? 'register' : 'login'}
          nextTemplate={nextTemplateParam}
          onSuccess={(tpl) => {
            if (tpl) {
              startApplicationFromTemplate(tpl);
            } else {
              navigate('/dashboard');
            }
          }}
        />
      );
    }

    // Protected routes
    if (authLoading) {
      return (
        <div className="max-w-5xl mx-auto px-4 py-12 text-sm text-slate-600">
          {t.common.loading}
        </div>
      );
    }

    if (!user) {
      return (
        <AuthPage
          initialMode="login"
          nextTemplate={nextTemplateParam}
          onSuccess={() => navigate('/dashboard')}
        />
      );
    }

    if (pathname === '/dashboard') {
      return <DashboardPage onNavigate={navigate} />;
    }
    if (pathname.startsWith('/apply/')) {
      const appId = pathname.slice('/apply/'.length);
      return <ApplicationWorkspacePage applicationId={appId} onNavigate={navigate} />;
    }
    if (pathname === '/profile') {
      return <ProfileAndPrivacyPage onNavigate={navigate} />;
    }
    if (pathname === '/admin') {
      if (user.role !== 'admin') {
        return <LandingPage onNavigate={navigate} />;
      }
      return <AdminPage />;
    }

    return <LandingPage onNavigate={navigate} />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopNav currentPath={pathname} onNavigate={navigate} />

      <main className="flex-1">{renderPage()}</main>

      <footer className="bg-white border-t border-slate-200 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <span className="font-semibold text-slate-800">FormBandhu</span> · {t.common.footerTagline}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="/about"
              onClick={(e) => {
                e.preventDefault();
                navigate('/about');
              }}
              className="hover:text-slate-900"
            >
              {t.nav.about}
            </a>
            <a href="https://mahadbt.maharashtra.gov.in/" target="_blank" rel="noopener noreferrer" className="hover:text-slate-900">
              MahaDBT
            </a>
            <a href="https://cetcell.mahacet.org/" target="_blank" rel="noopener noreferrer" className="hover:text-slate-900">
              CET Cell Maharashtra
            </a>
            <a href="https://aaplesarkar.mahaonline.gov.in/" target="_blank" rel="noopener noreferrer" className="hover:text-slate-900">
              Aaple Sarkar
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <AppShell />
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
