import type { Request, Response } from 'express';
import { cleanEnv } from './env.ts';
import { injectRobotsMetaIntoHtml, resolveRobotsPolicy } from './seoPolicy.ts';
import {
  SOCIAL_PREVIEW_HEIGHT,
  SOCIAL_PREVIEW_WIDTH,
  buildGenericProtectedMetadata,
  buildPublicCategoryMetadata,
  mapDemoSlugToCategory,
  resolveShareLocale,
  type RichSocialMetadata,
} from './socialPreviewEngine.ts';
import { socialSharing } from './socialSharing.ts';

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

function getQueryLang(req: Request): string | null {
  const raw = req.query && typeof req.query.lang === 'string' ? req.query.lang : null;
  if (raw) return raw;
  const orig = String(req.originalUrl || '');
  const qIdx = orig.indexOf('?');
  if (qIdx >= 0) {
    const params = new URLSearchParams(orig.slice(qIdx + 1));
    return params.get('lang');
  }
  return null;
}

function replaceTagOrInsert(html: string, pattern: RegExp, replacement: string): string {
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
  meta: RichSocialMetadata,
  robotsPolicy: 'index, follow' | 'noindex, nofollow, noarchive' = 'noindex, nofollow, noarchive'
): string {
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeImg = escapeHtmlAttr(meta.ogImageUrl);
  const safeImgAlt = escapeHtmlAttr(meta.ogImageAlt);
  const safeUrl = escapeHtmlAttr(meta.canonicalUrl);
  const safeLocale = escapeHtmlAttr(meta.ogLocale);
  const safeSiteName = escapeHtmlAttr(meta.ogSiteName);
  const safeType = escapeHtmlAttr(meta.ogType);
  const safeLang = escapeHtmlAttr(meta.locale);

  let out = html.replace(/<html\s+lang=["'][^"']*["']/i, `<html lang="${safeLang}"`);
  out = injectRobotsMetaIntoHtml(out, robotsPolicy);
  out = replaceTagOrInsert(out, /<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
  out = replaceTagOrInsert(
    out,
    /<meta\s+name=["']description["'][^>]*>/i,
    `<meta name="description" content="${safeDesc}" />`
  );
  out = replaceTagOrInsert(
    out,
    /<meta\s+property=["']og:site_name["'][^>]*>/i,
    `<meta property="og:site_name" content="${safeSiteName}" />`
  );
  out = replaceTagOrInsert(
    out,
    /<meta\s+property=["']og:type["'][^>]*>/i,
    `<meta property="og:type" content="${safeType}" />`
  );
  out = replaceTagOrInsert(
    out,
    /<meta\s+property=["']og:locale["'][^>]*>/i,
    `<meta property="og:locale" content="${safeLocale}" />`
  );
  // Remove stale og:locale:alternate tags before injecting fresh ones
  out = out.replace(/\s*<meta\s+property=["']og:locale:alternate["'][^>]*>/gi, '');
  if (out.includes('</head>') && Array.isArray(meta.ogLocaleAlternates)) {
    const altTags = meta.ogLocaleAlternates
      .map((alt) => `    <meta property="og:locale:alternate" content="${escapeHtmlAttr(alt)}" />`)
      .join('\n');
    if (altTags) {
      out = out.replace('</head>', `${altTags}\n  </head>`);
    }
  }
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
  if (meta.ogImageSecureUrl) {
    out = replaceTagOrInsert(
      out,
      /<meta\s+property=["']og:image:secure_url["'][^>]*>/i,
      `<meta property="og:image:secure_url" content="${escapeHtmlAttr(meta.ogImageSecureUrl)}" />`
    );
  } else {
    out = out.replace(/\s*<meta\s+property=["']og:image:secure_url["'][^>]*>/gi, '');
  }
  out = replaceTagOrInsert(
    out,
    /<meta\s+property=["']og:image:width["'][^>]*>/i,
    `<meta property="og:image:width" content="${String(meta.ogImageWidth || SOCIAL_PREVIEW_WIDTH)}" />`
  );
  out = replaceTagOrInsert(
    out,
    /<meta\s+property=["']og:image:height["'][^>]*>/i,
    `<meta property="og:image:height" content="${String(meta.ogImageHeight || SOCIAL_PREVIEW_HEIGHT)}" />`
  );
  out = replaceTagOrInsert(
    out,
    /<meta\s+property=["']og:image:alt["'][^>]*>/i,
    `<meta property="og:image:alt" content="${safeImgAlt}" />`
  );
  out = replaceTagOrInsert(
    out,
    /<meta\s+property=["']og:url["'][^>]*>/i,
    `<meta property="og:url" content="${safeUrl}" />`
  );
  out = replaceTagOrInsert(
    out,
    /<meta\s+name=["']twitter:card["'][^>]*>/i,
    `<meta name="twitter:card" content="summary_large_image" />`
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
  out = replaceTagOrInsert(
    out,
    /<meta\s+name=["']twitter:image:alt["'][^>]*>/i,
    `<meta name="twitter:image:alt" content="${safeImgAlt}" />`
  );

  if (meta.includeCanonical && !meta.isProtectedOrUnavailable) {
    out = replaceTagOrInsert(
      out,
      /<link\s+rel=["']canonical["'][^>]*>/i,
      `<link rel="canonical" href="${safeUrl}" />`
    );
  } else {
    out = out.replace(/\s*<link\s+rel=["']canonical["'][^>]*>/gi, '');
  }

  // Strip public WebApplication JSON-LD on protected/private pages for clean privacy hygiene
  if (meta.isProtectedOrUnavailable) {
    out = out.replace(/<script\s+type=["']application\/ld\+json["']>[\s\S]*?<\/script>/gi, '');
  }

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
  const queryLang = getQueryLang(req);
  const acceptLanguage =
    typeof req.headers['accept-language'] === 'string' ? req.headers['accept-language'] : null;

  let html = transformViteHtml
    ? await transformViteHtml(req.originalUrl, rawHtmlTemplate)
    : rawHtmlTemplate;

  const metadata = await socialSharing.getShareCrawlerMetadata(decodedToken, baseOrigin, {
    queryLang,
    acceptLanguage,
  });
  html = injectSocialShareMetadataIntoHtml(html, metadata, robotsPolicy);

  res.setHeader(
    'Cache-Control',
    metadata.isProtectedOrUnavailable
      ? 'private, no-store, max-age=0'
      : 'public, max-age=60, stale-while-revalidate=300'
  );
  res.setHeader('Vary', 'Accept-Language');
  res.setHeader('X-Robots-Tag', robotsPolicy);
  res.type('html').send(html);
}

export async function renderPublicRouteMetadataHtml(
  req: Request,
  res: Response,
  rawHtmlTemplate: string,
  transformViteHtml?: (url: string, html: string) => Promise<string>
): Promise<void> {
  const baseOrigin = resolveBaseOriginFromRequest(req);
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  const robotsPolicy = resolveRobotsPolicy(req.path, rawHost);
  const queryLang = getQueryLang(req);
  const acceptLanguage =
    typeof req.headers['accept-language'] === 'string' ? req.headers['accept-language'] : null;
  const locale = resolveShareLocale({ queryLang, acceptLanguage });

  let metadata: RichSocialMetadata;
  const demoMatch = req.path.match(/^\/demo\/([^/]+)\/?$/i);
  if (demoMatch) {
    const category = mapDemoSlugToCategory(demoMatch[1]) || 'generic';
    metadata = buildPublicCategoryMetadata(baseOrigin, req.path, category, locale);
  } else if (req.path === '/' || req.path === '/demos' || req.path === '/demos/') {
    metadata = buildPublicCategoryMetadata(baseOrigin, req.path === '/demos/' ? '/demos' : req.path, 'generic', locale);
  } else if (/^\/wedding-share\/?/i.test(req.path)) {
    // Wedding guest upload links always use generic romantic category preview — never leak token or pending/private guest info
    metadata = buildPublicCategoryMetadata(baseOrigin, '/wedding-share', 'wedding', locale);
    metadata.includeCanonical = false;
    metadata.isProtectedOrUnavailable = true;
  } else {
    metadata = buildGenericProtectedMetadata(
      baseOrigin,
      `${baseOrigin.replace(/\/+$/, '')}${req.path || '/'}`,
      locale
    );
  }

  let html = transformViteHtml
    ? await transformViteHtml(req.originalUrl, rawHtmlTemplate)
    : rawHtmlTemplate;
  html = injectSocialShareMetadataIntoHtml(html, metadata, robotsPolicy);

  res.setHeader(
    'Cache-Control',
    metadata.isProtectedOrUnavailable
      ? 'private, no-store, max-age=0'
      : 'public, max-age=120, stale-while-revalidate=600'
  );
  res.setHeader('Vary', 'Accept-Language');
  res.setHeader('X-Robots-Tag', robotsPolicy);
  res.type('html').send(html);
}
