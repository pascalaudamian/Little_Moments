import type { Request, Response } from 'express';
import { cleanEnv } from './env.ts';
import { injectRobotsMetaIntoHtml, resolveRobotsPolicy } from './seoPolicy.ts';
import { socialSharing, type ShareCrawlerMetadata } from './socialSharing.ts';

function escapeHtmlAttr(value: string): string {
  return String(value || '').replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      case "'":
        return '&#39;';
      default:
        return ch;
    }
  });
}

const SAFE_HOST_RE =
  /^(?:localhost|127\.0\.0\.1|\[::1\]|[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+)(?::\d{1,5})?$/i;

export function resolveBaseOriginFromRequest(req: Request): string {
  const configuredAppUrl = cleanEnv(process.env.APP_URL);
  if (
    configuredAppUrl &&
    (configuredAppUrl.startsWith('https://') || configuredAppUrl.startsWith('http://'))
  ) {
    try {
      return new URL(configuredAppUrl).origin;
    } catch {
      // fall through
    }
  }
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const proto = forwardedProto === 'https' || forwardedProto === 'http' ? forwardedProto : req.protocol;
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000')
    .split(',')[0]
    .trim();
  const host = SAFE_HOST_RE.test(rawHost) ? rawHost : 'localhost:3000';
  return `${proto}://${host}`;
}

function replaceTagOrInsert(
  html: string,
  pattern: RegExp,
  replacement: string
): string {
  if (pattern.test(html)) {
    return html.replace(pattern, replacement);
  }
  if (html.includes('</head>')) {
    return html.replace('</head>', `    ${replacement}\n  </head>`);
  }
  return html;
}

export function injectSocialShareMetadataIntoHtml(
  html: string,
  meta: ShareCrawlerMetadata,
  robotsPolicy: 'index, follow' | 'noindex, nofollow, noarchive' = 'noindex, nofollow, noarchive'
): string {
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeImg = escapeHtmlAttr(meta.ogImageUrl);
  const safeUrl = escapeHtmlAttr(meta.canonicalUrl);

  let out = injectRobotsMetaIntoHtml(html, robotsPolicy);
  out = replaceTagOrInsert(out, /<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
  out = replaceTagOrInsert(
    out,
    /<meta\s+name=["']description["'][^>]*>/i,
    `<meta name="description" content="${safeDesc}" />`
  );
  out = replaceTagOrInsert(
    out,
    /<meta\s+property=["']og:title["'][^>]*>/i,
    `<meta property="og:title" content="${safeTitle}" />`
  );
  out = replaceTagOrInsert(
    out,
    /<meta\s+property=["']og:description["'][^>]*>/i,
    `<meta property="og:description" content="${safeDesc}" />`
  );
  out = replaceTagOrInsert(
    out,
    /<meta\s+property=["']og:image["'][^>]*>/i,
    `<meta property="og:image" content="${safeImg}" />`
  );
  out = replaceTagOrInsert(
    out,
    /<meta\s+property=["']og:url["'][^>]*>/i,
    `<meta property="og:url" content="${safeUrl}" />`
  );
  out = replaceTagOrInsert(
    out,
    /<meta\s+name=["']twitter:title["'][^>]*>/i,
    `<meta name="twitter:title" content="${safeTitle}" />`
  );
  out = replaceTagOrInsert(
    out,
    /<meta\s+name=["']twitter:description["'][^>]*>/i,
    `<meta name="twitter:description" content="${safeDesc}" />`
  );
  out = replaceTagOrInsert(
    out,
    /<meta\s+name=["']twitter:image["'][^>]*>/i,
    `<meta name="twitter:image" content="${safeImg}" />`
  );
  return out;
}

export async function renderShareRouteHtml(
  req: Request,
  res: Response,
  rawHtmlTemplate: string,
  transformViteHtml?: (url: string, html: string) => Promise<string>
): Promise<void> {
  const tokenPart = req.path.replace(/^\/share\//, '').split('/')[0] || '';
  const decodedToken = tokenPart ? decodeURIComponent(tokenPart) : '';
  const baseOrigin = resolveBaseOriginFromRequest(req);
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  const robotsPolicy = resolveRobotsPolicy(req.path, rawHost);

  let html = transformViteHtml
    ? await transformViteHtml(req.originalUrl, rawHtmlTemplate)
    : rawHtmlTemplate;

  const metadata = await socialSharing.getShareCrawlerMetadata(decodedToken, baseOrigin);
  html = injectSocialShareMetadataIntoHtml(html, metadata, robotsPolicy);

  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('X-Robots-Tag', robotsPolicy);
  res.type('html').send(html);
}
