import type { SocialPlatformIconId } from '../components/sharing/SocialPlatformIcons';

export interface SocialDestinationMeta {
  id: SocialPlatformIconId;
  support: 'direct_url' | 'guided' | 'clipboard' | 'web_share';
  accentClass: string;
}

export const SOCIAL_DESTINATIONS: SocialDestinationMeta[] = [
  { id: 'whatsapp', support: 'direct_url', accentClass: 'text-[#1E8E5A] bg-[#EAF7F0] border-[#BCE3CE]' },
  { id: 'facebook', support: 'direct_url', accentClass: 'text-[#1877F2] bg-[#EDF4FF] border-[#C6DDFC]' },
  { id: 'messenger', support: 'guided', accentClass: 'text-[#0084FF] bg-[#EEF6FF] border-[#C5E0FF]' },
  { id: 'instagram', support: 'guided', accentClass: 'text-[#C13584] bg-[#FDF0F6] border-[#F0C6DE]' },
  { id: 'telegram', support: 'direct_url', accentClass: 'text-[#1C88BD] bg-[#ECF6FC] border-[#BBE0F4]' },
  { id: 'pinterest', support: 'direct_url', accentClass: 'text-[#BD081C] bg-[#FCEEEF] border-[#F2C6CB]' },
  { id: 'tiktok', support: 'guided', accentClass: 'text-[#1A1618] bg-[#F4F0F2] border-[#D9CED4]' },
  { id: 'x', support: 'direct_url', accentClass: 'text-[#1E1C1D] bg-[#F3F1F0] border-[#D6D1CE]' },
  { id: 'linkedin', support: 'direct_url', accentClass: 'text-[#0A66C2] bg-[#ECF4FC] border-[#C2DCF5]' },
  { id: 'email', support: 'direct_url', accentClass: 'text-[#7D243B] bg-[#FBF1F3] border-[#E7C9D0]' },
];

export interface BuildSharePayload {
  url: string;
  title: string;
  message: string;
  ogImageUrl?: string | null;
}

export function buildComposeText(title: string, message: string, url: string): string {
  const cleanMsg = message.trim();
  const base = cleanMsg ? `${title} — ${cleanMsg}` : title;
  return `${base}\n${url}`.trim();
}

export function buildDestinationShareUrl(
  platform: SocialPlatformIconId,
  payload: BuildSharePayload
): string | null {
  const url = encodeURIComponent(payload.url);
  const fullText = encodeURIComponent(
    payload.message.trim() ? `${payload.title} — ${payload.message.trim()}` : payload.title
  );
  const fullTextWithUrl = encodeURIComponent(
    buildComposeText(payload.title, payload.message, payload.url)
  );
  const emailSubject = encodeURIComponent(payload.title);
  const emailBody = encodeURIComponent(
    `${payload.message.trim() ? `${payload.message.trim()}\n\n` : ''}${payload.url}`
  );

  switch (platform) {
    case 'whatsapp':
      return `https://api.whatsapp.com/send?text=${fullTextWithUrl}`;
    case 'facebook':
      return `https://www.facebook.com/sharer/sharer.php?u=${url}&quote=${fullText}`;
    case 'telegram':
      return `https://t.me/share/url?url=${url}&text=${fullText}`;
    case 'pinterest': {
      const mediaParam = payload.ogImageUrl
        ? `&media=${encodeURIComponent(payload.ogImageUrl)}`
        : '';
      return `https://www.pinterest.com/pin/create/button/?url=${url}&description=${fullText}${mediaParam}`;
    }
    case 'x':
      return `https://twitter.com/intent/tweet?text=${fullText}&url=${url}`;
    case 'linkedin':
      return `https://www.linkedin.com/sharing/share-offsite/?url=${url}`;
    case 'email':
      return `mailto:?subject=${emailSubject}&body=${emailBody}`;
    case 'messenger': {
      const isMobile =
        typeof navigator !== 'undefined' &&
        /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
      return isMobile ? `fb-messenger://share/?link=${url}` : 'https://www.messenger.com/';
    }
    case 'instagram':
      return 'https://www.instagram.com/';
    case 'tiktok':
      return 'https://www.tiktok.com/upload';
    default:
      return null;
  }
}

export async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function isWebShareSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export async function triggerNativeWebShare(params: {
  title: string;
  text: string;
  url: string;
  file?: File | null;
}): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!isWebShareSupported()) return 'unsupported';
  try {
    if (
      params.file &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [params.file] })
    ) {
      await navigator.share({
        title: params.title,
        text: params.text,
        url: params.url,
        files: [params.file],
      });
      return 'shared';
    }
    await navigator.share({
      title: params.title,
      text: params.text,
      url: params.url,
    });
    return 'shared';
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'AbortError') return 'cancelled';
    return 'unsupported';
  }
}
