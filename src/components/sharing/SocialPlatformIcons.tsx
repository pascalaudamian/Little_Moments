import type { SVGProps } from 'react';

export type SocialPlatformIconId =
  | 'whatsapp'
  | 'facebook'
  | 'messenger'
  | 'instagram'
  | 'telegram'
  | 'pinterest'
  | 'tiktok'
  | 'x'
  | 'linkedin'
  | 'email'
  | 'copy_link'
  | 'native_share';

interface IconProps extends SVGProps<SVGSVGElement> {
  platform: SocialPlatformIconId;
}

export function SocialPlatformIcon({ platform, className = 'w-5 h-5', ...props }: IconProps) {
  switch (platform) {
    case 'whatsapp':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
          <path d="M12.04 2C6.51 2 2.02 6.49 2.02 12.02c0 1.77.46 3.5 1.34 5.02L2 22l5.1-1.34a10 10 0 0 0 4.94 1.3h.01c5.52 0 10.01-4.49 10.01-10.02A9.97 9.97 0 0 0 12.04 2Zm5.82 14.23c-.25.7-1.45 1.34-2.01 1.42-.52.08-1.18.11-1.91-.12-.44-.14-1-.33-1.72-.64-3.03-1.31-5-4.38-5.15-4.58-.15-.2-1.23-1.64-1.23-3.13 0-1.48.78-2.21 1.05-2.51.28-.3.6-.38.8-.38h.58c.19 0 .44-.07.69.53.25.61.85 2.1.92 2.25.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.4-.45.53-.15.15-.31.32-.13.63.18.3.78 1.29 1.67 2.09 1.15 1.03 2.12 1.35 2.42 1.5.3.15.48.13.66-.08.18-.2.75-.88.95-1.18.2-.3.4-.25.68-.15.28.1 1.76.83 2.06.98.3.15.5.23.58.35.07.13.07.73-.18 1.43Z" />
        </svg>
      );
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
          <path d="M13.5 22v-8h2.7l.4-3.1h-3.1V8.9c0-.9.25-1.52 1.54-1.52H16.7V4.6c-.29-.04-1.28-.12-2.43-.12-2.41 0-4.06 1.47-4.06 4.17v2.25H7.5V14h2.71v8h3.29Z" />
        </svg>
      );
    case 'messenger':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
          <path d="M12 2C6.37 2 2 6.14 2 11.7c0 2.91 1.19 5.42 3.13 7.15.16.14.26.35.27.57l.06 1.78a.8.8 0 0 0 1.12.71l1.99-.88c.17-.07.36-.09.54-.04.92.25 1.89.39 2.89.39 5.63 0 10-4.14 10-9.68S17.63 2 12 2Zm5.98 7.45-2.93 4.66a1.5 1.5 0 0 1-2.17.4l-2.34-1.75a.6.6 0 0 0-.72 0l-3.16 2.4c-.42.32-.97-.18-.69-.63l2.93-4.66a1.5 1.5 0 0 1 2.17-.4l2.34 1.75a.6.6 0 0 0 .72 0l3.16-2.4c.42-.32.97.18.69.63Z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" {...props}>
          <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
          <circle cx="12" cy="12" r="4.2" />
          <circle cx="17.4" cy="6.6" r="1.05" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'telegram':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
          <path d="M21.44 3.63a1.2 1.2 0 0 0-1.26-.16L2.76 10.67a1.1 1.1 0 0 0 .06 2.06l4.46 1.48 1.72 5.34a.9.9 0 0 0 1.5.34l2.5-2.47 4.46 3.28a1.15 1.15 0 0 0 1.8-.69l2.9-14.95a1.2 1.2 0 0 0-.72-1.43ZM9.45 14.37l7.97-6.85-5.99 7.82-.32 3.16-1.66-4.13Z" />
        </svg>
      );
    case 'pinterest':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
          <path d="M12.14 2C6.64 2 3.5 5.66 3.5 9.65c0 1.85.98 4.15 2.55 4.88.24.11.37.06.42-.16.04-.17.26-1.05.36-1.46a.39.39 0 0 0-.09-.38c-.52-.63-.93-1.8-.93-2.9 0-2.8 2.13-5.51 5.77-5.51 3.14 0 5.33 2.14 5.33 5.21 0 3.46-1.76 5.87-4.05 5.87-1.26 0-2.21-1.04-1.91-2.32.36-1.53 1.07-3.18 1.07-4.29 0-.99-.53-1.81-1.62-1.81-1.28 0-2.32 1.33-2.32 3.11 0 1.13.38 1.9.38 1.9s-1.27 5.37-1.5 6.37c-.4 1.72-.06 3.92.02 4.13.03.09.14.11.2.04.09-.12 1.21-1.62 1.54-2.85.1-.38.57-2.21.57-2.21.3.57 1.18 1.06 2.12 1.06 2.79 0 4.8-2.55 4.8-5.73C20.5 5.14 17.07 2 12.14 2Z" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
          <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5 2.6 2.6 0 0 1-2.6-2.59 2.6 2.6 0 0 1 3.38-2.48V9.67a5.73 5.73 0 0 0-.78-.05A5.72 5.72 0 0 0 4.15 15.3a5.72 5.72 0 0 0 5.71 5.7 5.72 5.72 0 0 0 5.68-5.7V9.02a7.34 7.34 0 0 0 4.31 1.38V7.31a4.28 4.28 0 0 1-3.25-1.49Z" />
        </svg>
      );
    case 'x':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" {...props}>
          <path d="M6.94 8.5a1.86 1.86 0 1 1 0-3.72 1.86 1.86 0 0 1 0 3.72ZM5.35 19.25h3.18V9.77H5.35v9.48Zm5.13-9.48h3.05v1.3h.04c.42-.8 1.46-1.65 3-1.65 3.21 0 3.8 2.11 3.8 4.86v4.97h-3.17v-4.41c0-1.05-.02-2.4-1.46-2.4-1.47 0-1.69 1.15-1.69 2.33v4.48h-3.17V9.77Z" />
        </svg>
      );
    case 'email':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" {...props}>
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <path d="m4 7 8 6 8-6" />
        </svg>
      );
    case 'copy_link':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" {...props}>
          <path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11.2 4.72" />
          <path d="M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 1 0 7.07 7.07l1.62-1.61" />
        </svg>
      );
    case 'native_share':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" {...props}>
          <path d="M12 3v12" />
          <path d="m7 8 5-5 5 5" />
          <path d="M5 15v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" />
        </svg>
      );
  }
}
