import React from 'react';
import { Info } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.tsx';

interface PrototypeDisclaimerBannerProps {
  className?: string;
}

export function PrototypeDisclaimerBanner({ className = '' }: PrototypeDisclaimerBannerProps) {
  const { t } = useLanguage();

  return (
    <div
      role="note"
      aria-label="Prototype disclaimer"
      className={`p-3.5 bg-amber-50 border border-amber-200 rounded text-xs sm:text-sm text-amber-900 flex items-start gap-2.5 leading-relaxed ${className}`}
    >
      <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
      <span>{t.common.prototypeDisclaimer}</span>
    </div>
  );
}
