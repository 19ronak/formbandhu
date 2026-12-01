import React from 'react';
import { ArrowRight, Check, FileSearch, Layers, Shield } from 'lucide-react';
import { PrototypeDisclaimerBanner } from '../components/PrototypeDisclaimerBanner.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useLanguage } from '../context/LanguageContext.tsx';

interface LandingPageProps {
  onNavigate: (path: string) => void;
}

export function LandingPage({ onNavigate }: LandingPageProps) {
  const { t } = useLanguage();
  const { user } = useAuth();

  return (
    <div className="space-y-12 pb-12">
      {/* Hero Split */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
            <p className="text-xs font-medium text-slate-500">
              {t.landing.kicker}
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold tracking-tight text-slate-900 leading-[1.15]">
              {t.landing.headline}
            </h1>
            <p className="text-base text-slate-600 max-w-2xl leading-relaxed">
              {t.landing.subheadline}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/catalogue')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 rounded hover:bg-blue-800"
              >
                <span>{t.landing.primaryCta}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate(user ? '/dashboard' : '/about')}
                className="inline-flex items-center px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded hover:bg-slate-50"
              >
                {user ? t.nav.dashboard : t.landing.secondaryCta}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded p-6 flex flex-col justify-between space-y-5">
            <div>
              <p className="text-xs font-medium text-slate-500">{t.landing.guidesKicker}</p>
              <h2 className="text-lg font-semibold text-slate-900 mt-1">
                {t.landing.guidesTitle}
              </h2>
              <p className="text-sm text-slate-600 mt-1.5">
                {t.landing.guidesSubtitle}
              </p>
            </div>

            <div className="space-y-3 text-sm">
              <button
                type="button"
                onClick={() => onNavigate('/catalogue')}
                className="w-full text-left p-3.5 bg-white border border-slate-200 rounded hover:border-blue-400 transition-colors"
              >
                <p className="font-semibold text-slate-900">{t.landing.guideScholarshipTitle}</p>
                <p className="text-xs text-slate-600 mt-0.5">{t.landing.guideScholarshipDesc}</p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/catalogue')}
                className="w-full text-left p-3.5 bg-white border border-slate-200 rounded hover:border-blue-400 transition-colors"
              >
                <p className="font-semibold text-slate-900">{t.landing.guideAdmissionTitle}</p>
                <p className="text-xs text-slate-600 mt-0.5">{t.landing.guideAdmissionDesc}</p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/physical-form')}
                className="w-full text-left p-3.5 bg-white border border-slate-200 rounded hover:border-blue-400 transition-colors"
              >
                <p className="font-semibold text-slate-900">{t.landing.guidePaperTitle}</p>
                <p className="text-xs text-slate-600 mt-0.5">{t.landing.guidePaperDesc}</p>
              </button>
            </div>

            <p className="text-xs text-slate-500 pt-1 border-t border-slate-200">
              {t.common.syntheticNotice}
            </p>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <PrototypeDisclaimerBanner />
      </div>

      {/* Mechanism Steps */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-2xl font-semibold text-slate-900">{t.landing.howTitle}</h2>
          <button
            type="button"
            onClick={() => onNavigate('/physical-form')}
            className="text-sm font-medium text-blue-700 hover:underline inline-flex items-center gap-1.5"
          >
            <FileSearch className="w-4 h-4" />
            <span>{t.landing.openPhysicalFormBtn}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded p-6 space-y-2.5">
            <Layers className="w-5 h-5 text-blue-700" />
            <h3 className="text-base font-semibold text-slate-900">{t.landing.step1Title}</h3>
            <p className="text-sm text-slate-600 leading-relaxed">{t.landing.step1Body}</p>
          </div>

          <div className="bg-white border border-slate-200 rounded p-6 space-y-2.5">
            <Check className="w-5 h-5 text-blue-700" />
            <h3 className="text-base font-semibold text-slate-900">{t.landing.step2Title}</h3>
            <p className="text-sm text-slate-600 leading-relaxed">{t.landing.step2Body}</p>
          </div>

          <div className="bg-white border border-slate-200 rounded p-6 space-y-2.5">
            <Shield className="w-5 h-5 text-blue-700" />
            <h3 className="text-base font-semibold text-slate-900">{t.landing.step3Title}</h3>
            <p className="text-sm text-slate-600 leading-relaxed">{t.landing.step3Body}</p>
          </div>
        </div>
      </section>

      {/* Honest Scope Boundaries */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-white border border-slate-200 rounded p-6 space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">{t.landing.scopeTitle}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
            <div className="space-y-1.5">
              <p className="font-semibold text-emerald-800">{t.landing.scopePrototypeTitle}</p>
              <p className="text-slate-600 leading-relaxed">{t.landing.scopePrototype}</p>
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold text-amber-800">{t.landing.scopeDemoTitle}</p>
              <p className="text-slate-600 leading-relaxed">{t.landing.scopeDemo}</p>
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold text-slate-800">{t.landing.scopeFutureTitle}</p>
              <p className="text-slate-600 leading-relaxed">{t.landing.scopeFuture}</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
