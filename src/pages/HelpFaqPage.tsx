import React from 'react';
import { useLanguage } from '../context/LanguageContext.tsx';

export function HelpFaqPage() {
  const { t } = useLanguage();

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900">{t.faq.title}</h1>
        <p className="text-sm text-slate-600">{t.faq.subtitle}</p>
      </div>

      <div className="divide-y divide-slate-200 bg-white border border-slate-200 rounded">
        {t.faq.items.map((item, idx) => (
          <div key={idx} className="p-5 sm:p-6 space-y-2">
            <h2 className="text-base font-semibold text-slate-900">{item.q}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{item.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
