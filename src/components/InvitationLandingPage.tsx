import React, { useEffect, useState } from 'react';
import { Gift, Sparkles, AlertCircle, ArrowRight, UserPlus, LogIn, CalendarHeart, Images } from 'lucide-react';
import { acceptInvitationToken, fetchInvitationPreview } from '../lib/api';
import type { InvitationPreviewResponse, ResourceType, UserProfile } from '../types/calendar';
import { useToast } from './ToastContext';
import { BrandMark } from './BrandMark';
import { GoldenMemoryThread } from './brand/GoldenMemoryThread';
import { LanguageDropdown } from './LanguageDropdown';
import { AccessibilityTrigger } from './AccessibilityMenu';

const ORNAMENT_IMAGE = '/src/assets/images/ornament_ribbon_detail_1796115385220.webp';

export interface AcceptedInviteTarget {
  resourceType?: ResourceType;
  calendarId?: string | null;
  memoryWallId?: string | null;
  experienceId?: string | null;
}

interface InvitationLandingPageProps {
  token: string;
  authChecking?: boolean;
  isAuthenticated: boolean;
  user?: UserProfile | null;
  onAccepted: (target: AcceptedInviteTarget) => Promise<void> | void;
  onNavigateLogin: () => void;
  onNavigateSignUp: () => void;
}

export function InvitationLandingPage({
  token,
  authChecking = false,
  isAuthenticated,
  user,
  onAccepted,
  onNavigateLogin,
  onNavigateSignUp,
}: InvitationLandingPageProps) {
  const { notify } = useToast();
  const [preview, setPreview] = useState<InvitationPreviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [imgError, setImgError] = useState(false);
  const [loadErrorState, setLoadErrorState] = useState<'none' | 'rate_limited' | 'temporary'>(
    'none'
  );
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadErrorState('none');
    fetchInvitationPreview(token)
      .then((res) => {
        if (active) setPreview(res);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const apiErr = err as { status?: number; message?: string };
        const msg = String(apiErr?.message || '').toLowerCase();
        if (apiErr?.status === 429 || msg.includes('too many')) {
          setLoadErrorState('rate_limited');
        } else {
          setLoadErrorState('temporary');
        }
        setPreview(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, reloadKey]);

  const canAcceptWithoutAccount = Boolean(
    preview?.valid &&
      preview.resource_type === 'calendar' &&
      preview.invited_role !== 'editor'
  );

  const handleAccept = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!isAuthenticated && !canAcceptWithoutAccount) {
      onNavigateLogin();
      return;
    }
    setAccepting(true);
    try {
      const accepted = await acceptInvitationToken(token, displayName.trim());
      const isWall = accepted.resourceType === 'memory_wall';
      const isExp = accepted.resourceType === 'experience';
      notify(
        isWall
          ? 'Invitation accepted. Welcome to the Memory Wall!'
          : isExp
          ? 'Invitation accepted. Welcome to the family keepsake!'
          : 'Invitation accepted. Welcome to the family calendar!',
        'success'
      );
      await onAccepted({
        resourceType: accepted.resourceType,
        calendarId: accepted.calendarId,
        memoryWallId: accepted.memoryWallId,
        experienceId: accepted.experienceId,
      });
    } catch (err) {
      notify((err as Error).message, 'error');
      const refreshed = await fetchInvitationPreview(token).catch(() => null);
      if (refreshed) setPreview(refreshed);
    } finally {
      setAccepting(false);
    }
  };

  const invalidReasonCopy: Record<InvitationPreviewResponse['reason'], string> = {
    valid: '',
    invalid: 'This private invitation link is not recognized. Please ask the owner for a fresh link.',
    expired: 'This invitation link has expired. Please ask the owner to create a new invitation.',
    revoked: 'Access for this invitation link has been revoked by the owner.',
    exhausted: 'This invitation link has reached its maximum number of uses.',
  };

  const isWallPreview = preview?.resource_type === 'memory_wall';
  const isExperiencePreview = preview?.resource_type === 'experience';
  const fallbackNamePreview = user?.full_name?.trim() || 'Family Member';
  const isBusyLoading = loading || authChecking;

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4 py-8 sm:py-12 gap-4"
      style={{ backgroundColor: 'var(--app-background)' }}
    >
      <header className="max-w-3xl w-full flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <BrandMark variant="wordmark" tone="dark" size="sm" allowStacked={false} />
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <LanguageDropdown id="invite-language-select" compactOnMobile />
          <AccessibilityTrigger compact />
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="app-surface max-w-3xl w-full overflow-hidden grid grid-cols-1 md:grid-cols-12 focus:outline-none">
        <div
          className="md:col-span-5 relative min-h-[200px] sm:min-h-[220px]"
          style={{ backgroundColor: 'var(--app-primary-soft)' }}
        >
          {!imgError ? (
            <img
              src={ORNAMENT_IMAGE}
              alt="Gold star Christmas ornament with silk ribbon"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-8">
              <Gift className="w-10 h-10" style={{ color: 'var(--app-primary)' }} />
            </div>
          )}
        </div>

        <div className="md:col-span-7 p-5 sm:p-10 flex flex-col justify-center">
          <p className="text-xs font-medium tracking-wide" style={{ color: 'var(--app-primary)' }}>
            STORYNORA · Private Family Invitation
          </p>

          {isBusyLoading ? (
            <div className="py-10 space-y-3">
              <div
                className="h-8 w-48 rounded-lg animate-pulse"
                style={{ backgroundColor: 'var(--app-background)' }}
              />
              <div
                className="h-4 w-64 rounded-lg animate-pulse"
                style={{ backgroundColor: 'var(--app-background)' }}
              />
            </div>
          ) : preview?.valid ? (
            <>
              <h1
                className="mt-2 font-serif-display text-3xl sm:text-4xl font-medium"
                style={{ color: 'var(--app-text)' }}
              >
                You&apos;re Invited!
              </h1>
              <p
                className="mt-1.5 text-sm leading-relaxed"
                style={{ color: 'var(--app-muted)' }}
              >
                {isWallPreview
                  ? "You've been invited to view a private family Memory Wall."
                  : isExperiencePreview
                  ? "You've been invited to view a private family keepsake."
                  : "You've been invited to view a private family Advent Calendar."}
              </p>

              <GoldenMemoryThread variant="divider" opacity={0.6} className="my-4" />

              <div
                className="rounded-2xl border p-4 space-y-1.5"
                style={{
                  backgroundColor: 'var(--app-background)',
                  borderColor: 'var(--app-border)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium" style={{ color: 'var(--app-primary)' }}>
                    {isWallPreview || isExperiencePreview ? (
                      <Images className="w-3.5 h-3.5" />
                    ) : (
                      <CalendarHeart className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isWallPreview
                        ? 'Private Family Memory Wall'
                        : isExperiencePreview
                        ? 'Private Family Experience'
                        : 'Private Family Advent Calendar'}
                    </span>
                  </div>
                  {preview.invited_role && (
                    <span
                      className="text-[11px] font-medium px-2 py-0.5 rounded-md border capitalize"
                      style={{
                        borderColor: 'var(--app-border)',
                        backgroundColor: 'var(--app-surface)',
                        color: 'var(--app-primary)',
                      }}
                    >
                      {preview.invited_role} access
                    </span>
                  )}
                </div>
                <p
                  className="font-serif-display text-xl sm:text-2xl"
                  style={{ color: 'var(--app-text)' }}
                >
                  {isWallPreview
                    ? 'Shared Family Memory Wall'
                    : isExperiencePreview
                    ? 'Shared Family Keepsake'
                    : 'Shared Family Advent Calendar'}
                </p>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                  {canAcceptWithoutAccount && !isAuthenticated
                    ? 'Details and photographs remain private until you accept this invitation.'
                    : 'Details and photographs remain private until you sign in and accept this invitation.'}
                </p>
              </div>

              {isAuthenticated || canAcceptWithoutAccount ? (
                <form onSubmit={handleAccept} className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="invite-display-name"
                      className="block text-xs font-medium mb-1.5"
                      style={{ color: 'var(--app-text)' }}
                    >
                      Your name (optional)
                    </label>
                    <input
                      id="invite-display-name"
                      type="text"
                      maxLength={80}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Enter your name..."
                      autoComplete="name"
                      className="app-input w-full min-h-[44px] px-4 py-2.5 text-base sm:text-sm"
                    />
                    <p className="mt-1.5 text-xs" style={{ color: 'var(--app-muted)' }}>
                      {!isAuthenticated && canAcceptWithoutAccount ? (
                        <>
                          No account required. Your name will appear on your reactions and family notes, or leave blank to continue as{' '}
                          <span className="font-medium" style={{ color: 'var(--app-text)' }}>
                            Family Member
                          </span>
                          .
                        </>
                      ) : (
                        <>
                          You can leave this field empty and continue.
                          {!displayName.trim() && (
                            <>
                              {' '}
                              You will appear as{' '}
                              <span className="font-medium" style={{ color: 'var(--app-text)' }}>
                                {fallbackNamePreview}
                              </span>
                              .
                            </>
                          )}
                        </>
                      )}
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={accepting}
                    className="app-btn-primary w-full min-h-[48px] px-6 py-3 text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{accepting ? 'Opening Private Calendar...' : 'Accept Invitation'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <div className="mt-5 space-y-3">
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                    Sign in or create a free family account to accept this invitation. You&apos;ll return right here to open the calendar.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={onNavigateSignUp}
                      className="app-btn-primary w-full min-h-[46px] px-4 py-2.5 text-sm font-medium flex items-center justify-center gap-2"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Create Account</span>
                    </button>
                    <button
                      type="button"
                      onClick={onNavigateLogin}
                      className="app-btn-secondary w-full min-h-[46px] px-4 py-2.5 text-sm font-medium flex items-center justify-center gap-2"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>Sign In</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : loadErrorState !== 'none' ? (
            <>
              <div className="mt-3 flex items-center gap-2" style={{ color: 'var(--app-warning, #B45309)' }}>
                <AlertCircle className="w-5 h-5 shrink-0" />
                <h1
                  className="font-serif-display text-3xl font-medium"
                  style={{ color: 'var(--app-text)' }}
                >
                  {loadErrorState === 'rate_limited'
                    ? 'Too Many Attempts'
                    : 'Unable to Check Invitation'}
                </h1>
              </div>
              <p
                className="mt-2 text-sm leading-relaxed"
                style={{ color: 'var(--app-muted)' }}
              >
                {loadErrorState === 'rate_limited'
                  ? 'Too many invitation checks were sent in a short time. Please wait a moment and try again.'
                  : 'A temporary connection issue prevented us from verifying this invitation. Please try again.'}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setReloadKey((k) => k + 1)}
                  className="app-btn-primary min-h-[44px] px-5 py-2.5 text-sm font-medium"
                >
                  Try Again
                </button>
                <button
                  type="button"
                  onClick={onNavigateLogin}
                  className="app-btn-secondary min-h-[44px] px-5 py-2.5 text-sm font-medium"
                >
                  Sign In Instead
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="mt-3 flex items-center gap-2" style={{ color: 'var(--app-error)' }}>
                <AlertCircle className="w-5 h-5 shrink-0" />
                <h1
                  className="font-serif-display text-3xl font-medium"
                  style={{ color: 'var(--app-text)' }}
                >
                  Invitation Unavailable
                </h1>
              </div>
              <p
                className="mt-2 text-sm leading-relaxed"
                style={{ color: 'var(--app-muted)' }}
              >
                {invalidReasonCopy[preview?.reason || 'invalid']}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={onNavigateLogin}
                  className="app-btn-primary min-h-[44px] px-5 py-2.5 text-sm font-medium"
                >
                  Sign In Instead
                </button>
              </div>
            </>
          )}

          <div
            className="mt-6 pt-5 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
            style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
          >
            {isAuthenticated && user ? (
              <>
                <span className="truncate">
                  Signed in as{' '}
                  <strong className="font-medium" style={{ color: 'var(--app-text)' }}>
                    {user.email}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={onNavigateLogin}
                  className="min-h-[44px] sm:min-h-[28px] inline-flex items-center font-medium shrink-0 transition-colors"
                  style={{ color: 'var(--app-primary)' }}
                >
                  Switch Account
                </button>
              </>
            ) : (
              <>
                <span>Private family invitation</span>
                <button
                  type="button"
                  onClick={onNavigateLogin}
                  className="min-h-[44px] sm:min-h-[28px] inline-flex items-center font-medium transition-colors"
                  style={{ color: 'var(--app-primary)' }}
                >
                  Sign In
                </button>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
