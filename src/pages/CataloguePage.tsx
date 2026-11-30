import React, { useEffect, useState } from 'react';
import { ExternalLink, Info, Play } from 'lucide-react';
import { PrototypeDisclaimerBanner } from '../components/PrototypeDisclaimerBanner.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useLanguage } from '../context/LanguageContext.tsx';
import { pickText } from '../i18n/translations.ts';
import { apiFetch } from '../lib/api.ts';
import type { ServiceTemplateSchema } from '../types/template.ts';

interface CategoryRow {
  id: string;
  slug: string;
  name_en: string;
  name_hi: string;
  name_mr: string;
}

interface CataloguePageProps {
  onNavigate: (path: string) => void;
  onStartTemplate: (templateId: string) => void;
}

export function CataloguePage({ onNavigate, onStartTemplate }: CataloguePageProps) {
  const { language, t } = useLanguage();
  const { user } = useAuth();
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [templates, setTemplates] = useState<ServiceTemplateSchema[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [inspecting, setInspecting] = useState<ServiceTemplateSchema | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiFetch<{ categories: CategoryRow[] }>('/api/categories'),
      apiFetch<{ templates: ServiceTemplateSchema[] }>('/api/templates'),
    ])
      .then(([catRes, tplRes]) => {
        setCategories(catRes.categories);
        setTemplates(tplRes.templates);
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, []);

  const filtered =
    selectedCategory === 'all'
      ? templates
      : templates.filter((tpl) => tpl.categoryId === selectedCategory);

  const handleStart = (templateId: string) => {
    if (!user) {
      onNavigate(`/login?nextTemplate=${encodeURIComponent(templateId)}`);
      return;
    }
    onStartTemplate(templateId);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900">{t.catalogue.title}</h1>
        <p className="text-sm text-slate-600 max-w-3xl">{t.catalogue.subtitle}</p>
      </div>

      <PrototypeDisclaimerBanner />

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded w-fit" role="tablist">
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
            selectedCategory === 'all' ? 'bg-white text-slate-900 border border-slate-200' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {t.catalogue.allCategories}
        </button>
        {categories.map((cat) => {
          const catLabel =
            language === 'hi' ? cat.name_hi : language === 'mr' ? cat.name_mr : cat.name_en;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
                selectedCategory === cat.id
                  ? 'bg-white text-slate-900 border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {catLabel}
            </button>
          );
        })}
      </div>

      {loading && <p className="text-sm text-slate-600">{t.common.loading}</p>}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded text-sm text-red-800">{error}</div>
      )}

      {!loading && !error && (
        <div className="space-y-5">
          {filtered.map((tpl) => (
            <article key={tpl.id} className="bg-white border border-slate-200 rounded p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>{tpl.officialSource.portalName}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {t.common.lastVerified}: <span className="font-mono">{tpl.officialSource.lastVerifiedDate}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{tpl.sections.length} {t.common.stepsLabel}</span>
                  </div>
                  <h2 className="text-xl font-semibold text-slate-900">
                    {pickText(tpl.title, language)}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {pickText(tpl.shortDescription, language)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setInspecting(inspecting?.id === tpl.id ? null : tpl)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
                  >
                    <Info className="w-3.5 h-3.5" />
                    <span>{t.catalogue.inspectTemplate}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStart(tpl.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded hover:bg-blue-800"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{t.catalogue.startApplication}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-200 text-xs text-slate-600">
                <div>
                  <p className="font-semibold text-slate-800">{t.catalogue.intendedFor}</p>
                  <p className="mt-1 leading-relaxed">{pickText(tpl.intendedApplicantGroup, language)}</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-800">{t.catalogue.authority}</p>
                  <p className="mt-1">{pickText(tpl.officialSource.authorityName, language)}</p>
                  <a
                    href={tpl.officialSource.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-blue-700 hover:underline mt-1"
                  >
                    <span>{tpl.officialSource.officialUrl}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div>
                  <p className="font-semibold text-slate-800">{t.catalogue.eligibilityNote}</p>
                  <p className="mt-1 leading-relaxed">{pickText(tpl.eligibilityGuidance, language)}</p>
                </div>
              </div>

              {inspecting?.id === tpl.id && (
                <div className="pt-4 border-t border-slate-200">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded space-y-1.5">
                      <p className="font-semibold text-slate-900">{t.catalogue.verifiedPoints}</p>
                      <ul className="list-disc list-inside text-slate-700 space-y-1">
                        {tpl.officialSource.verifiedPoints.map((pt, i) => (
                          <li key={i}>{pickText(pt, language)}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded space-y-1.5">
                      <p className="font-semibold text-amber-900">{t.catalogue.pendingConfirmation}</p>
                      <ul className="list-disc list-inside text-amber-900 space-y-1">
                        {tpl.officialSource.pendingConfirmationPoints.map((pt, i) => (
                          <li key={i}>{pickText(pt, language)}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
