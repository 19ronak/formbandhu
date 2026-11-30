import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useLanguage } from '../context/LanguageContext.tsx';
import { apiFetch } from '../lib/api.ts';

interface AuthPageProps {
  initialMode?: 'login' | 'register';
  nextTemplate?: string | null;
  onSuccess: (nextTemplate?: string | null) => void;
}

export function AuthPage({ initialMode = 'login', nextTemplate, onSuccess }: AuthPageProps) {
  const { language, t } = useLanguage();
  const { login, register } = useAuth();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forgotMessage, setForgotMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setForgotMessage(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
        onSuccess(nextTemplate);
      } else if (mode === 'register') {
        await register(fullName, email, password, language);
        onSuccess(nextTemplate);
      } else {
        const res = await apiFetch<{ message: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setForgotMessage(res.message);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white border border-slate-200 rounded p-6 sm:p-8 space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            {mode === 'register'
              ? t.auth.registerTitle
              : mode === 'forgot'
                ? t.auth.forgotNoticeTitle
                : t.auth.signInTitle}
          </h1>
          <p className="text-xs text-slate-500 mt-1">{t.common.syntheticNotice}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="block text-sm font-medium text-slate-800 mb-1">
                {t.auth.fullNameLabel}
              </label>
              <input
                id="auth-name"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-sm font-medium text-slate-800 mb-1">
              {t.auth.emailLabel}
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
            />
          </div>

          {mode !== 'forgot' && (
            <div>
              <label htmlFor="auth-password" className="block text-sm font-medium text-slate-800 mb-1">
                {t.auth.passwordLabel}
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 pr-10 border border-slate-300 rounded text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? t.common.hidePassword : t.common.showPassword}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-800"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-800" role="alert">
              {error}
            </div>
          )}

          {forgotMessage && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded text-xs text-amber-900" role="status">
              {forgotMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 bg-blue-700 text-white text-sm font-medium rounded hover:bg-blue-800 disabled:opacity-60"
          >
            {submitting
              ? t.common.loading
              : mode === 'register'
                ? t.auth.registerBtn
                : mode === 'forgot'
                  ? t.auth.requestResetBtn
                  : t.auth.signInBtn}
          </button>
        </form>

        <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setForgotMessage(null);
              setMode(mode === 'register' ? 'login' : 'register');
            }}
            className="text-blue-700 hover:underline font-medium"
          >
            {mode === 'register' ? t.auth.switchToLogin : t.auth.switchToRegister}
          </button>

          {mode === 'login' && (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode('forgot');
              }}
              className="text-slate-600 hover:underline"
            >
              {t.auth.forgotPasswordBtn}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
