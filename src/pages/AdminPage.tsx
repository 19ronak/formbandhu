import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { useLanguage } from '../context/LanguageContext.tsx';
import { apiFetch } from '../lib/api.ts';

interface AdminOverview {
  counts: {
    users: number;
    applications: number;
    transfers: number;
    testPortalSubmissions: number;
  };
  templates: Array<{
    id: string;
    slug: string;
    categoryId: string;
    activeVersion: number;
    status: 'active' | 'disabled' | 'archived';
    updatedAt: string;
    officialSourceName: string;
    officialSourceUrl: string;
    academicYear: string;
    lastVerifiedDate: string;
  }>;
  auditEvents: Array<{
    id: string;
    user_id: string | null;
    actor_role: string | null;
    event_type: string;
    resource_type: string | null;
    resource_id: string | null;
    created_at: string;
  }>;
}

export function AdminPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setError(null);
    try {
      const ov = await apiFetch<AdminOverview>('/api/admin/overview');
      setOverview(ov);
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadOverview();
    }
  }, [user, loadOverview]);

  const handleStatusChange = async (templateId: string, nextStatus: 'active' | 'disabled' | 'archived') => {
    setError(null);
    setMsg(null);
    try {
      await apiFetch(`/api/admin/templates/${templateId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setMsg(t.admin.statusUpdatedMsg.replace('{id}', templateId).replace('{status}', nextStatus));
      await loadOverview();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleClearAllActivity = async () => {
    setError(null);
    setMsg(null);
    try {
      await apiFetch('/api/admin/audit-events', { method: 'DELETE' });
      setOverview((prev) => (prev ? { ...prev, auditEvents: [] } : prev));
      setMsg(t.admin.activityClearedMsg);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleClearSingleActivity = async (eventId: string) => {
    setError(null);
    try {
      await apiFetch(`/api/admin/audit-events/${eventId}`, { method: 'DELETE' });
      setOverview((prev) =>
        prev ? { ...prev, auditEvents: prev.auditEvents.filter((ev) => ev.id !== eventId) } : prev,
      );
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-sm text-slate-600">
        {t.admin.restrictedMsg}
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          {t.admin.title}
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          {t.admin.subtitle}
        </p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded text-sm text-red-800" role="alert">
          {error}
        </div>
      )}
      {msg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded text-sm text-emerald-900" role="status">
          {msg}
        </div>
      )}

      {overview && (
        <>
          <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded p-4">
              <p className="text-xs text-slate-500">{t.admin.usersCount}</p>
              <p className="text-2xl font-semibold font-mono tabular-nums mt-1">{overview.counts.users}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded p-4">
              <p className="text-xs text-slate-500">{t.admin.appsCount}</p>
              <p className="text-2xl font-semibold font-mono tabular-nums mt-1">{overview.counts.applications}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded p-4">
              <p className="text-xs text-slate-500">{t.admin.transfersCount}</p>
              <p className="text-2xl font-semibold font-mono tabular-nums mt-1">{overview.counts.transfers}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded p-4">
              <p className="text-xs text-slate-500">{t.admin.receiptsCount}</p>
              <p className="text-2xl font-semibold font-mono tabular-nums mt-1">{overview.counts.testPortalSubmissions}</p>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded p-6 space-y-4">
            <h2 className="text-lg font-semibold text-slate-900">{t.admin.guidesHeading}</h2>
            <div className="overflow-x-auto border border-slate-200 rounded">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">{t.admin.colServiceId}</th>
                    <th className="px-3 py-2.5 font-medium">{t.admin.colVersion}</th>
                    <th className="px-3 py-2.5 font-medium">{t.admin.colSourceDate}</th>
                    <th className="px-3 py-2.5 font-medium">{t.admin.colStatus}</th>
                    <th className="px-3 py-2.5 font-medium text-right">{t.admin.colActions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {overview.templates.map((tpl) => (
                    <tr key={tpl.id}>
                      <td className="px-3 py-2.5 font-mono font-medium text-slate-900">{tpl.id}</td>
                      <td className="px-3 py-2.5 font-mono">v{tpl.activeVersion}</td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {tpl.officialSourceName} · <span className="font-mono">{tpl.lastVerifiedDate}</span>
                      </td>
                      <td className="px-3 py-2.5 capitalize">{tpl.status}</td>
                      <td className="px-3 py-2.5 text-right space-x-2 whitespace-nowrap">
                        {tpl.status !== 'active' && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(tpl.id, 'active')}
                            className="text-emerald-700 hover:underline font-medium"
                          >
                            {t.admin.activateBtn}
                          </button>
                        )}
                        {tpl.status === 'active' && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(tpl.id, 'disabled')}
                            className="text-amber-700 hover:underline font-medium"
                          >
                            {t.admin.disableBtn}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-slate-900">{t.admin.recentActivityHeading}</h2>
              {overview.auditEvents.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAllActivity}
                  className="px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded hover:bg-red-100"
                >
                  {t.admin.clearAllBtn}
                </button>
              )}
            </div>
            {overview.auditEvents.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">{t.admin.noActivityMsg}</p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-medium">{t.admin.colTimestamp}</th>
                      <th className="px-3 py-2 font-medium">{t.admin.colEvent}</th>
                      <th className="px-3 py-2 font-medium">{t.admin.colRole}</th>
                      <th className="px-3 py-2 font-medium">{t.admin.colResource}</th>
                      <th className="px-3 py-2 font-medium text-right">{t.admin.colActions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {overview.auditEvents.map((ev) => (
                      <tr key={ev.id}>
                        <td className="px-3 py-2 font-mono tabular-nums text-slate-600">
                          {new Date(ev.created_at).toLocaleString()}
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-900">{ev.event_type}</td>
                        <td className="px-3 py-2">{ev.actor_role || 'system'}</td>
                        <td className="px-3 py-2 font-mono text-slate-600">
                          {ev.resource_type ? `${ev.resource_type}:${ev.resource_id}` : '—'}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleClearSingleActivity(ev.id)}
                            className="text-red-700 hover:underline font-medium"
                          >
                            {t.admin.clearBtn}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
