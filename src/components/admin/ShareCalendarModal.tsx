import { useEffect, useState } from 'react';
import { Copy, Check, Download, Mail, MessageCircle, QrCode, Sparkles, X } from 'lucide-react';
import { createFamilyInvitation, fetchQrCodeDataUrl } from '../../lib/api';
import type { FamilyInvitationRecord } from '../../types/calendar';
import { useToast } from '../ToastContext';
import { useOverlayBack } from '../../lib/overlayHistory';

interface ShareCalendarModalProps {
  open: boolean;
  calendarId: string;
  calendarTitle: string;
  babyName: string;
  onClose: () => void;
  onInvitationCreated?: (invitation: FamilyInvitationRecord) => void;
}

export function ShareCalendarModal({
  open,
  calendarId,
  calendarTitle,
  babyName,
  onClose,
  onInvitationCreated,
}: ShareCalendarModalProps) {
  const { notify } = useToast();
  const [invitedName, setInvitedName] = useState('');
  const [invitedEmail, setInvitedEmail] = useState('');
  const [expiresInDays, setExpiresInDays] = useState<number>(30);
  const [generatedUrl, setGeneratedUrl] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState(false);

  useOverlayBack('share-calendar-modal', open, onClose);

  useEffect(() => {
    setGeneratedUrl('');
    setQrDataUrl('');
    setCopied(false);
  }, [calendarId]);

  if (!open) return null;

  const titleDisplay = babyName
    ? `${calendarTitle} – ${babyName}'s First Christmas`
    : `${calendarTitle} – Baby's First Christmas`;

  const shareText = generatedUrl
    ? `You're invited to discover ${titleDisplay}! A little surprise and a beautiful memory are waiting for you every day. Open your personal invitation here: ${generatedUrl}`
    : '';

  const handleGenerate = async () => {
    setCreating(true);
    setCopied(false);
    setQrDataUrl('');
    try {
      const res = await createFamilyInvitation(
        {
          invited_name: invitedName.trim() || 'Family & Friends',
          invited_email: invitedEmail.trim(),
          expires_in_days: expiresInDays > 0 ? expiresInDays : null,
          max_uses: 10,
        },
        calendarId
      );
      const url = `${window.location.origin}/invite/${encodeURIComponent(res.rawToken)}`;
      setGeneratedUrl(url);
      onInvitationCreated?.(res.invitation);
      const qr = await fetchQrCodeDataUrl(url).catch(() => null);
      if (qr?.dataUrl) {
        setQrDataUrl(qr.dataUrl);
      }
      notify('Personal invitation link & QR code generated.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = async () => {
    if (!generatedUrl) return;
    await navigator.clipboard?.writeText(generatedUrl);
    setCopied(true);
    notify('Invitation link copied to clipboard.', 'success');
    window.setTimeout(() => setCopied(false), 2500);
  };

  const whatsappHref = generatedUrl
    ? `https://wa.me/?text=${encodeURIComponent(shareText)}`
    : '#';

  const emailSubject = encodeURIComponent(`You're Invited: ${titleDisplay}`);
  const emailBody = encodeURIComponent(shareText);
  const emailHref = generatedUrl
    ? `mailto:${encodeURIComponent(invitedEmail.trim())}?subject=${emailSubject}&body=${emailBody}`
    : '#';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="app-surface w-full max-w-lg p-4 sm:p-8 shadow-2xl space-y-5 max-h-[92dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 sm:gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
              Private Family Access
            </p>
            <h2
              className="mt-1 font-serif-display text-2xl sm:text-3xl font-medium"
              style={{ color: 'var(--app-text)' }}
            >
              Share My Advent Calendar
            </h2>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
              Generate a unique personal invitation link &amp; printable QR code. Recipients first see the private &ldquo;You&apos;re Invited!&rdquo; page, then open the full interactive Advent Calendar after accepting.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sharing dialog"
            className="min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] shrink-0 rounded-xl flex items-center justify-center"
            style={{ color: 'var(--app-muted)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
              Recipient Name (Optional)
            </label>
            <input
              type="text"
              value={invitedName}
              onChange={(e) => setInvitedName(e.target.value)}
              placeholder="e.g. Grandma & Grandpa"
              className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3.5 py-2 text-base sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
              Recipient Email (Optional)
            </label>
            <input
              type="email"
              value={invitedEmail}
              onChange={(e) => setInvitedEmail(e.target.value)}
              placeholder="grandma@family.com"
              className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3.5 py-2 text-base sm:text-sm"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
          <div className="flex-1 min-w-0">
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
              Link Expiration
            </label>
            <select
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(Number(e.target.value))}
              className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3.5 py-2 text-base sm:text-sm"
            >
              <option value={7}>Expires in 7 days</option>
              <option value={30}>Expires in 30 days</option>
              <option value={90}>Expires in 90 days</option>
              <option value={0}>No expiration</option>
            </select>
          </div>
          <button
            type="button"
            disabled={creating}
            onClick={handleGenerate}
            className="app-btn-primary min-h-[44px] sm:min-h-[42px] px-5 py-2 text-sm font-medium flex items-center justify-center gap-2 sm:whitespace-nowrap disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{creating ? 'Generating...' : 'Generate New Invitation'}</span>
          </button>
        </div>

        {generatedUrl && (
          <div
            className="rounded-2xl border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--app-background)',
              borderColor: 'var(--app-primary)',
            }}
          >
            <div>
              <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
                Personal Invitation URL
              </p>
              <p className="mt-1 text-xs break-all select-all" style={{ color: 'var(--app-text)' }}>
                {generatedUrl}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="app-btn-secondary min-h-[44px] sm:min-h-[42px] px-3 py-2 text-xs font-medium flex items-center justify-center gap-1.5"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5" style={{ color: 'var(--app-success)' }} />
                ) : (
                  <Copy className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                )}
                <span>{copied ? 'Copied' : 'Copy Link'}</span>
              </button>

              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="app-btn-secondary min-h-[44px] sm:min-h-[42px] px-3 py-2 text-xs font-medium flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" style={{ color: 'var(--app-success)' }} />
                <span>WhatsApp</span>
              </a>

              <a
                href={emailHref}
                className="app-btn-secondary min-h-[44px] sm:min-h-[42px] px-3 py-2 text-xs font-medium flex items-center justify-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                <span>Email</span>
              </a>
            </div>

            {qrDataUrl && (
              <div
                className="pt-3 border-t flex flex-col min-[380px]:flex-row items-start min-[380px]:items-center gap-4"
                style={{ borderColor: 'var(--app-border)' }}
              >
                <img
                  src={qrDataUrl}
                  alt="Invitation QR Code"
                  className="w-24 h-24 rounded-lg border bg-white p-1 shrink-0"
                  style={{ borderColor: 'var(--app-border)' }}
                />
                <div className="space-y-2 min-w-0">
                  <p className="text-xs flex items-center gap-1.5 font-medium" style={{ color: 'var(--app-text)' }}>
                    <QrCode className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
                    <span>Printable Family QR Code</span>
                  </p>
                  <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                    Include in Christmas cards or table settings for instant phone scanning.
                  </p>
                  <a
                    href={qrDataUrl}
                    download="advent-calendar-invite-qr.png"
                    className="app-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 py-1 text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
                    <span>Download QR PNG</span>
                  </a>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
