import React, { useState } from 'react';
import { Eye, EyeOff, Moon, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useLanguage } from '../context/LanguageContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';
import { apiFetch } from '../lib/api.ts';
import {
  calculateCompletedAge,
  hasDangerousScriptContent,
  isJunkOrSymbolSpam,
  isValidIndianMobile,
  isValidPersonName,
  parseStrictDate,
} from '../lib/engine.ts';
import type { LanguageCode, UserProfile } from '../types/template.ts';

interface ProfilePageProps {
  onNavigate: (path: string) => void;
}

export function ProfileAndPrivacyPage({ onNavigate }: ProfilePageProps) {
  const { user, setUserDirect, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { theme, setTheme } = useTheme();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [dob, setDob] = useState(user?.dob || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [district, setDistrict] = useState(user?.district || '');
  const [addressLine, setAddressLine] = useState(user?.addressLine || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [langSavedMsg, setLangSavedMsg] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteAcct, setConfirmDeleteAcct] = useState(false);

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8">
        <p className="text-sm text-slate-600">{t.profile.signInRequiredMsg}</p>
      </div>
    );
  }

  const handleInstantLanguageSelect = async (nextLang: LanguageCode) => {
    setLanguage(nextLang);
    setLangSavedMsg(null);
    setError(null);
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: fullName || user.fullName,
          preferredLanguage: nextLang,
          dob,
          phone,
          district,
          addressLine,
        }),
      });
      setUserDirect(res.user);
      setLangSavedMsg(
        nextLang === 'mr'
          ? 'भाषा मराठीवर जतन केली आहे. तुम्ही साइन आउट किंवा रिफ्रेश केले तरीही ती कायम राहील.'
          : nextLang === 'hi'
            ? 'भाषा हिन्दी में सहेजी गई है। लॉग आउट या पेज रिफ्रेश करने पर भी यही रहेगी।'
            : 'Language saved as English. It will remain constant across refreshes and logins until you change it here.',
      );
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setProfileMsg(null);

    if (fullName.trim() !== '' && (hasDangerousScriptContent(fullName) || !isValidPersonName(fullName))) {
      setError(t.profile.invalidNameError);
      return;
    }
    if (phone.trim() !== '' && !isValidIndianMobile(phone)) {
      setError(t.profile.invalidPhoneError);
      return;
    }
    if (dob.trim() !== '') {
      const parsedDob = parseStrictDate(dob);
      if (!parsedDob) {
        setError(t.profile.invalidDobError);
        return;
      }
      const today = new Date();
      const todayUtc = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
      if (parsedDob.getTime() > todayUtc.getTime()) {
        setError(t.profile.futureDobError);
        return;
      }
      const age = calculateCompletedAge(parsedDob, today);
      if (age < 5 || age > 115) {
        setError(t.profile.invalidAgeError);
        return;
      }
    }
    for (const txt of [district, addressLine]) {
      if (txt.trim() !== '' && (hasDangerousScriptContent(txt) || isJunkOrSymbolSpam(txt))) {
        setError(t.profile.invalidAddressError);
        return;
      }
    }

    setSavingProfile(true);
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName,
          preferredLanguage: language,
          dob,
          phone,
          district,
          addressLine,
        }),
      });
      setUserDirect(res.user);
      setProfileMsg(t.profile.profileSavedMsg);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    setError(null);
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setPwMsg(t.profile.passwordUpdatedMsg);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDeleteAccount = async () => {
    setError(null);
    try {
      await apiFetch('/api/auth/account', { method: 'DELETE' });
      await logout();
      onNavigate('/');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const langChoices: { code: LanguageCode; native: string }[] = [
    { code: 'en', native: 'English' },
    { code: 'hi', native: 'हिन्दी' },
    { code: 'mr', native: 'मराठी' },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">{t.nav.profile}</h1>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded text-sm text-red-800" role="alert">
          {error}
        </div>
      )}

      {/* Permanent System Language & Theme Preferences */}
      <section className="bg-white border border-slate-200 rounded p-6 space-y-5">
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-base font-semibold text-slate-900">
            {t.profile.langThemeTitle}
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            {t.profile.langThemeSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-700">{t.common.languageLabel}</p>
            <div className="grid grid-cols-3 gap-2">
              {langChoices.map((choice) => (
                <button
                  key={choice.code}
                  type="button"
                  onClick={() => handleInstantLanguageSelect(choice.code)}
                  className={`px-3 py-2.5 text-sm font-medium rounded border text-center ${
                    language === choice.code
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {choice.native}
                </button>
              ))}
            </div>
            {langSavedMsg && (
              <p className="text-xs text-emerald-700 font-medium pt-1" role="status">
                {langSavedMsg}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-700">{t.profile.appearanceLabel}</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`inline-flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-medium rounded border ${
                  theme === 'light'
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100'
                }`}
              >
                <Sun className="w-4 h-4" />
                <span>{t.common.lightMode}</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`inline-flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-medium rounded border ${
                  theme === 'dark'
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100'
                }`}
              >
                <Moon className="w-4 h-4" />
                <span>{t.common.darkMode}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <form onSubmit={handleSaveProfile} className="bg-white border border-slate-200 rounded p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <h2 className="text-base font-semibold text-slate-900">{t.profile.applicantDetailsTitle}</h2>
          <span className="text-xs font-mono text-slate-500">{user.email}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t.profile.fullNameLabel}</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t.profile.districtLabel}</label>
            <input
              type="text"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t.profile.phoneLabel}</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t.profile.dobLabel}</label>
            <input
              type="date"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">{t.profile.addressLabel}</label>
            <input
              type="text"
              value={addressLine}
              onChange={(e) => setAddressLine(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
            />
          </div>
        </div>

        {profileMsg && <p className="text-xs text-emerald-700 font-medium">{profileMsg}</p>}

        <button
          type="submit"
          disabled={savingProfile}
          className="px-4 py-2 text-sm font-medium bg-blue-700 text-white rounded hover:bg-blue-800"
        >
          {savingProfile ? t.common.saving : t.profile.saveProfileBtn}
        </button>
      </form>

      {!user.isDemoAccount && (
        <form onSubmit={handleChangePassword} className="bg-white border border-slate-200 rounded p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">{t.profile.changePasswordTitle}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t.profile.currentPasswordLabel}</label>
              <div className="relative">
                <input
                  type={showCurrentPassword ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 pr-10 border border-slate-300 rounded text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword((prev) => !prev)}
                  aria-label={showCurrentPassword ? t.profile.hideCurrentPassword : t.profile.showCurrentPassword}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-800"
                >
                  {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t.profile.newPasswordLabel}</label>
              <div className="relative">
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 pr-10 border border-slate-300 rounded text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={showNewPassword ? t.profile.hideNewPassword : t.profile.showNewPassword}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-500 hover:text-slate-800"
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
          {pwMsg && <p className="text-xs text-emerald-700 font-medium">{pwMsg}</p>}
          <button
            type="submit"
            className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded hover:bg-slate-800"
          >
            {t.profile.updatePasswordBtn}
          </button>
        </form>
      )}

      {/* Privacy Notice & Data Controls */}
      <section className="bg-white border border-slate-200 rounded p-6 space-y-3 text-sm text-slate-700">
        <h2 className="text-base font-semibold text-slate-900">{t.profile.privacyTitle}</h2>
        <ul className="list-disc list-inside space-y-1.5 text-xs leading-relaxed">
          <li><strong>{t.profile.collectedDataLabel}</strong> {t.profile.collectedDataText}</li>
          <li><strong>{t.profile.privateStorageLabel}</strong> {t.profile.privateStorageText}</li>
          <li><strong>{t.profile.receiptCodeLabel}</strong> {t.profile.receiptCodeText}</li>
          <li><strong>{t.profile.officialPortalsLabel}</strong> {t.profile.officialPortalsText}</li>
        </ul>

        {!user.isDemoAccount && (
          <div className="pt-3 border-t border-slate-200">
            {confirmDeleteAcct ? (
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs text-red-800 font-medium">
                  {t.profile.deleteConfirmMsg}
                </span>
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  className="px-3 py-1.5 text-xs font-medium bg-red-700 text-white rounded hover:bg-red-800"
                >
                  {t.profile.confirmDeleteBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteAcct(false)}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded"
                >
                  {t.common.cancel}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteAcct(true)}
                className="px-3.5 py-2 text-xs font-medium text-red-700 border border-red-300 rounded hover:bg-red-50"
              >
                {t.profile.deleteAccountBtn}
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
