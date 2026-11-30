import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { ConfigurableFormEngine } from '../components/ConfigurableFormEngine.tsx';
import { useLanguage } from '../context/LanguageContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type {
  ApplicationRecord,
  ServiceTemplateSchema,
  TransferRequestRecord,
  UploadedDocumentRecord,
} from '../types/template.ts';

interface WorkspaceProps {
  applicationId: string;
  onNavigate: (path: string) => void;
}

export function ApplicationWorkspacePage({ applicationId, onNavigate }: WorkspaceProps) {
  const { t } = useLanguage();
  const [application, setApplication] = useState<ApplicationRecord | null>(null);
  const [template, setTemplate] = useState<ServiceTemplateSchema | null>(null);
  const [documents, setDocuments] = useState<UploadedDocumentRecord[]>([]);
  const [transfers, setTransfers] = useState<TransferRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    apiFetch<{
      application: ApplicationRecord;
      template: ServiceTemplateSchema;
      documents: UploadedDocumentRecord[];
      transfers: TransferRequestRecord[];
    }>(`/api/applications/${applicationId}`)
      .then((res) => {
        setApplication(res.application);
        setTemplate(res.template);
        setDocuments(res.documents);
        setTransfers(res.transfers);
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [applicationId]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 text-sm text-slate-600">
        {t.common.loading}
      </div>
    );
  }

  if (error || !application || !template) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-4">
        <div className="p-4 bg-red-50 border border-red-200 rounded text-sm text-red-800">
          {error || t.common.unableToLoadApp}
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/dashboard')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.common.returnToDashboard}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-5">
      <button
        type="button"
        onClick={() => onNavigate('/dashboard')}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>{t.nav.dashboard}</span>
      </button>

      <ConfigurableFormEngine
        application={application}
        template={template}
        initialDocuments={documents}
        initialTransfers={transfers}
        onApplicationUpdated={setApplication}
        onGoToDashboard={() => onNavigate('/dashboard')}
      />
    </div>
  );
}
