import React, { useCallback, useEffect, useState } from 'react';
import { FolderOpen, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { PrototypeDisclaimerBanner } from '../components/PrototypeDisclaimerBanner.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useLanguage } from '../context/LanguageContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type { ApplicationRecord } from '../types/template.ts';

interface DashboardPageProps {
  onNavigate: (path: string) => void;
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [resettingDemo, setResettingDemo] = useState(false);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ applications: ApplicationRecord[] }>('/api/applications');
      setApplications(res.applications);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) loadApplications();
  }, [user, loadApplications]);

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/applications/${id}`, { method: 'DELETE' });
      setApplications((prev) => prev.filter((a) => a.id !== id));
      setConfirmDeleteId(null);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleResetDemo = async () => {
    setResettingDemo(true);
    try {
      await apiFetch('/api/auth/demo-reset', { method: 'POST' });
      await loadApplications();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setResettingDemo(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{t.dashboard.title}</h1>
          <p className="text-sm text-slate-600 mt-1">{t.dashboard.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {user?.isDemoAccount && (
            <button
              type="button"
              disabled={resettingDemo}
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{resettingDemo ? t.common.resetting : t.dashboard.resetDemoBtn}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('/catalogue')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded hover:bg-blue-800"
          >
            <Plus className="w-4 h-4" />
            <span>{t.dashboard.newApplicationBtn}</span>
          </button>
        </div>
      </div>

      <PrototypeDisclaimerBanner />

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded text-sm text-red-800" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded p-6 text-sm text-slate-600">
          {t.common.loading}
        </div>
      ) : applications.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded p-8 text-center space-y-3">
          <FolderOpen className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-base font-semibold text-slate-900">{t.dashboard.emptyTitle}</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">{t.dashboard.emptyBody}</p>
          <button
            type="button"
            onClick={() => onNavigate('/catalogue')}
            className="px-4 py-2 text-sm font-medium bg-blue-700 text-white rounded hover:bg-blue-800"
          >
            {t.landing.primaryCta}
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">{t.dashboard.colApplication}</th>
                  <th className="px-4 py-3 font-medium">{t.dashboard.colTemplate}</th>
                  <th className="px-4 py-3 font-medium">{t.dashboard.colUpdated}</th>
                  <th className="px-4 py-3 font-medium">{t.dashboard.colStatus}</th>
                  <th className="px-4 py-3 font-medium">{t.dashboard.colReference}</th>
                  <th className="px-4 py-3 font-medium text-right">{t.dashboard.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {applications.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/apply/${app.id}`)}
                        className="font-medium text-slate-900 hover:text-blue-700 hover:underline text-left"
                      >
                        {app.title}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 font-mono">
                      {app.templateId} · v{app.templateVersion}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 font-mono tabular-nums">
                      {new Date(app.updatedAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-800">
                      {t.statuses[app.status] || app.status}
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-slate-700 tabular-nums">
                      {app.submissionReference || '—'}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-3">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/apply/${app.id}`)}
                        className="text-xs font-medium text-blue-700 hover:underline"
                      >
                        {t.common.resume}
                      </button>
                      {confirmDeleteId === app.id ? (
                        <span className="inline-flex items-center gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => handleDelete(app.id)}
                            className="font-semibold text-red-700 hover:underline"
                          >
                            {t.common.confirm}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-slate-600 hover:underline"
                          >
                            {t.common.cancel}
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(app.id)}
                          className="text-xs text-red-700 hover:underline inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{t.common.delete}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
