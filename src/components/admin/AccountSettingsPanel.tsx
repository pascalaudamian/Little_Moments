import React, { useEffect, useState } from 'react';
import { Check, Cookie, Copy, Gift, Globe, KeyRound, Layers, LogOut, ShieldCheck } from 'lucide-react';
import {
  claimReferralCode,
  fetchAccountDetails,
  fetchEntitlements,
  fetchReferrals,
  resetAdminPassword,
  updateAccountProfile,
} from '../../lib/api';
import { LANGUAGE_OPTIONS, useI18n, type SupportedLanguage } from '../../lib/i18n';
import {
  fetchServerPrivacyConsent,
  openCookieSettings,
  PRIVACY_POLICY_VERSION,
  readStoredConsent,
  subscribeConsentChange,
  type PrivacyConsentRecord,
} from '../../lib/privacyConsent';
import { formatStorageBytes } from '../../lib/storageFormat';
import type { EntitlementSnapshot, UserProfile } from '../../types/calendar';
import { useToast } from '../ToastContext';
import { StorageUsageSection } from './StorageUsageSection';

interface AccountSettingsPanelProps {
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => void;
}

export function AccountSettingsPanel({
  user,
  onUserUpdated,
  onLogout,
}: AccountSettingsPanelProps) {
  const { notify } = useToast();
  const { language, setLanguage } = useI18n();
  const [fullName, setFullName] = useState(user.full_name || '');
  const [email, setEmail] = useState(user.email || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPw, setUpdatingPw] = useState(false);

  const [sessionInfo, setSessionInfo] = useState<{
    cookieProtected: boolean;
    csrfProtected: boolean;
    timezone: string;
  } | null>(null);
  const [entitlements, setEntitlements] = useState<EntitlementSnapshot | null>(null);
  const [referralCode, setReferralCode] = useState('');
  const [totalReferralClaims, setTotalReferralClaims] = useState(0);
  const [claimInput, setClaimInput] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [privacyRecord, setPrivacyRecord] = useState<PrivacyConsentRecord | null>(() => {
    const local = readStoredConsent();
    if (!local) return null;
    return {
      consentId: null,
      ...local,
      policyVersion: PRIVACY_POLICY_VERSION,
      updatedAt: null,
      withdrawnAt: null,
    };
  });

  useEffect(() => {
    setFullName(user.full_name || '');
    setEmail(user.email || '');
  }, [user.full_name, user.email]);

  useEffect(() => {
    fetchAccountDetails()
      .then((res) => setSessionInfo(res.sessionInfo))
      .catch(() => {});
    fetchEntitlements()
      .then((res) => setEntitlements(res.entitlements))
      .catch(() => {});
    fetchReferrals()
      .then((res) => {
        setReferralCode(res.referral_code);
        setTotalReferralClaims(res.total_claims || 0);
      })
      .catch(() => {});
    fetchServerPrivacyConsent()
      .then((record) => {
        if (record) setPrivacyRecord(record);
      })
      .catch(() => {});
    return subscribeConsentChange((record) => {
      setPrivacyRecord(record);
    });
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await updateAccountProfile({
        full_name: fullName.trim(),
        email: email.trim(),
      });
      onUserUpdated(res.user);
      notify('Account profile updated.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      notify('New password must be at least 8 characters.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      notify('New passwords do not match.', 'error');
      return;
    }
    setUpdatingPw(true);
    try {
      await resetAdminPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify('Password updated successfully.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setUpdatingPw(false);
    }
  };

  const handleClaimReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!claimInput.trim()) return;
    setClaiming(true);
    try {
      await claimReferralCode(claimInput.trim());
      notify('Family referral code redeemed!', 'success');
      setClaimInput('');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div
        className="pb-5 border-b flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        style={{ borderColor: 'var(--app-border)' }}
      >
        <div>
          <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
            Profile &amp; Preferences
          </p>
          <h1
            className="mt-1 font-serif-display text-3xl sm:text-4xl font-medium"
            style={{ color: 'var(--app-text)' }}
          >
            Account Settings
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--app-muted)' }}>
            Manage your personal details, interface language, plan allowances, referrals, and password.
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="app-btn-secondary min-h-[44px] sm:min-h-[42px] px-4 py-2 text-xs font-medium hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 flex items-center gap-2 self-start sm:self-auto"
          style={{ color: 'var(--app-muted)' }}
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Role & Active Session Card */}
      <div className="app-card p-6 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
          <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
            Role &amp; Session Security
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div
            className="rounded-xl border p-3.5"
            style={{ backgroundColor: 'var(--app-background)', borderColor: 'var(--app-border)' }}
          >
            <p style={{ color: 'var(--app-muted)' }}>Assigned Role</p>
            <p className="mt-1 text-sm font-medium capitalize" style={{ color: 'var(--app-text)' }}>
              {user.role.replace('_', ' ')}
            </p>
          </div>
          <div
            className="rounded-xl border p-3.5"
            style={{ backgroundColor: 'var(--app-background)', borderColor: 'var(--app-border)' }}
          >
            <p style={{ color: 'var(--app-muted)' }}>Session Transport</p>
            <p className="mt-1 text-sm font-medium" style={{ color: 'var(--app-text)' }}>
              {sessionInfo?.cookieProtected ? 'HTTP-Only Secure Cookie' : 'Verified Session'}
            </p>
          </div>
          <div
            className="rounded-xl border p-3.5"
            style={{ backgroundColor: 'var(--app-background)', borderColor: 'var(--app-border)' }}
          >
            <p style={{ color: 'var(--app-muted)' }}>Calendar Timezone</p>
            <p className="mt-1 text-sm font-medium" style={{ color: 'var(--app-text)' }}>
              {sessionInfo?.timezone || 'Europe/Bucharest'}
            </p>
          </div>
        </div>
      </div>

      {/* Entitlements & Storage + Language Card */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="app-card p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
            <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
              Interface Language
            </h2>
          </div>
          <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
            Choose your preferred workspace display language.
          </p>
          <select
            value={language}
            onChange={(e) => {
              const nextLang = e.target.value as SupportedLanguage;
              setLanguage(nextLang);
              notify('Interface language updated.', 'success');
            }}
            className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.nativeLabel} ({opt.label})
              </option>
            ))}
          </select>
        </div>

        <div className="app-card p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
            <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
              Plan &amp; Storage Usage
            </h2>
          </div>
          {entitlements ? (
            <div className="space-y-1.5 text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
              <p className="text-sm font-medium capitalize" style={{ color: 'var(--app-text)' }}>
                {entitlements.plan_tier} Plan · All Experience Builders Included
              </p>
              <p>
                Storage: {formatStorageBytes(entitlements.storage_used_bytes)} /{' '}
                {formatStorageBytes(entitlements.storage_limit_bytes)}
              </p>
              <p>
                PDF Exports This Month: {entitlements.exports_this_month} /{' '}
                {entitlements.exports_limit_month}
              </p>
            </div>
          ) : (
            <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
              Loading plan allowances...
            </p>
          )}
        </div>
      </div>

      {/* Detailed Storage Quota & Breakdown */}
      <StorageUsageSection />

      {/* Privacy & Cookie Preferences Card */}
      <div className="app-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Cookie className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
              <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                Privacy &amp; Cookie Preferences
              </h2>
            </div>
            <p className="mt-1 text-xs" style={{ color: 'var(--app-muted)' }}>
              Policy {privacyRecord?.policyVersion || PRIVACY_POLICY_VERSION} · Analytics &amp; marketing trackers remain inactive unless enabled.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openCookieSettings()}
            className="app-btn-secondary min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs font-medium self-start sm:self-auto"
          >
            Manage Cookie Settings
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div
            className="rounded-xl border p-3"
            style={{ backgroundColor: 'var(--app-background)', borderColor: 'var(--app-border)' }}
          >
            <p style={{ color: 'var(--app-muted)' }}>Necessary</p>
            <p className="mt-1 font-medium" style={{ color: 'var(--app-text)' }}>Always active</p>
          </div>
          <div
            className="rounded-xl border p-3"
            style={{ backgroundColor: 'var(--app-background)', borderColor: 'var(--app-border)' }}
          >
            <p style={{ color: 'var(--app-muted)' }}>Preferences</p>
            <p className="mt-1 font-medium" style={{ color: 'var(--app-text)' }}>
              {privacyRecord?.preferences ? 'Allowed' : 'Off'}
            </p>
          </div>
          <div
            className="rounded-xl border p-3"
            style={{ backgroundColor: 'var(--app-background)', borderColor: 'var(--app-border)' }}
          >
            <p style={{ color: 'var(--app-muted)' }}>Analytics</p>
            <p className="mt-1 font-medium" style={{ color: 'var(--app-text)' }}>
              {privacyRecord?.analytics ? 'Allowed (none active)' : 'Off'}
            </p>
          </div>
          <div
            className="rounded-xl border p-3"
            style={{ backgroundColor: 'var(--app-background)', borderColor: 'var(--app-border)' }}
          >
            <p style={{ color: 'var(--app-muted)' }}>Marketing</p>
            <p className="mt-1 font-medium" style={{ color: 'var(--app-text)' }}>
              {privacyRecord?.marketing ? 'Allowed (none active)' : 'Off'}
            </p>
          </div>
        </div>

        {privacyRecord?.withdrawnAt && (
          <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
            Optional consent withdrawn on {new Date(privacyRecord.withdrawnAt).toLocaleDateString()}.
          </p>
        )}
      </div>

      {/* Referral Card */}
      <div className="app-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Gift className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
          <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
            Share With Other Families
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div className="space-y-1.5 min-w-0">
            <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
              Your Personal Referral Code ({totalReferralClaims} claimed)
            </p>
            <div className="flex flex-wrap min-[380px]:flex-nowrap items-center gap-2">
              <code
                className="flex-1 min-w-0 truncate min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border text-sm font-semibold tracking-wider flex items-center"
                style={{
                  borderColor: 'var(--app-border)',
                  backgroundColor: 'var(--app-background)',
                  color: 'var(--app-text)',
                }}
              >
                {referralCode || 'LITTLE-MOMENTS'}
              </code>
              <button
                type="button"
                disabled={!referralCode}
                onClick={() => {
                  void navigator.clipboard?.writeText(referralCode);
                  notify('Referral code copied.', 'success');
                }}
                className="app-btn-secondary min-h-[44px] sm:min-h-[40px] px-3 py-2 text-xs font-medium flex items-center gap-1.5 shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </button>
            </div>
          </div>

          <form onSubmit={(e) => void handleClaimReferral(e)} className="flex flex-wrap min-[380px]:flex-nowrap items-center gap-2 min-w-0">
            <input
              type="text"
              value={claimInput}
              onChange={(e) => setClaimInput(e.target.value)}
              placeholder="Enter friend's referral code"
              className="app-input flex-1 min-w-0 min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-sm uppercase"
            />
            <button
              type="submit"
              disabled={claiming || !claimInput.trim()}
              className="app-btn-primary min-h-[44px] sm:min-h-[40px] px-4 py-1.5 text-xs font-medium disabled:opacity-50 shrink-0"
            >
              {claiming ? '...' : 'Claim'}
            </button>
          </form>
        </div>
      </div>

      {/* Profile Update Form */}
      <form onSubmit={handleSaveProfile} className="app-card p-6 space-y-4">
        <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
          Personal Details
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
              Full Name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name"
              className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={savingProfile}
          className="app-btn-primary min-h-[44px] px-5 py-2 text-sm font-medium flex items-center gap-2 disabled:opacity-50"
        >
          <Check className="w-4 h-4" />
          <span>{savingProfile ? 'Saving...' : 'Save Account Details'}</span>
        </button>
      </form>

      {/* Password Update Form */}
      <form onSubmit={handleChangePassword} className="app-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
          <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
            Change Password
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password"
            autoComplete="current-password"
            className="app-input min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
          />
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (8+ chars)"
            autoComplete="new-password"
            className="app-input min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
          />
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm new password"
            autoComplete="new-password"
            className="app-input min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={updatingPw || !currentPassword || !newPassword}
          className="app-btn-secondary min-h-[44px] sm:min-h-[42px] px-4 py-2 text-xs font-medium disabled:opacity-50"
        >
          {updatingPw ? 'Updating Password...' : 'Update Password'}
        </button>
      </form>
    </div>
  );
}
