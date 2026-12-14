import { cleanEnv, isValidHttpUrl } from './env.ts';

export type RobotsPolicy = 'index, follow' | 'noindex, nofollow, noarchive';

const PRIVATE_ROUTE_PREFIXES = [
  '/api',
  '/workspace',
  '/admin',
  '/invite',
  '/share',
  '/wedding-share',
  '/memory-wall',
  '/experience',
  '/memories',
  '/gallery',
  '/calendar',
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
] as const;

const PUBLIC_INDEXABLE_PREFIXES = ['/demo', '/demos'] as const;

function extractHostname(hostOrUrl: string | undefined | null): string {
  const raw = cleanEnv(hostOrUrl).split(',')[0].trim().toLowerCase();
  if (!raw) return '';
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    try {
      return new URL(raw).hostname.toLowerCase();
    } catch {
      return '';
    }
  }
  if (raw.startsWith('[')) {
    const endIdx = raw.indexOf(']');
    return endIdx > 0 ? raw.slice(1, endIdx).toLowerCase() : raw;
  }
  return raw.split(':')[0].trim().toLowerCase();
}

function isNonProdOrStagingHost(host: string, allowRailwaySubdomainIndexing: boolean): boolean {
  if (!host) return false;
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  if (host.includes('staging') || host.includes('preview')) {
    return true;
  }
  if (host.endsWith('.up.railway.app') && !allowRailwaySubdomainIndexing) {
    return true;
  }
  return false;
}

export function isStagingEnvironment(
  requestHost?: string | null,
  env: NodeJS.ProcessEnv = process.env
): boolean {
  const seoAllow = cleanEnv(env.SEO_ALLOW_INDEXING).toLowerCase();
  if (seoAllow === 'false' || seoAllow === '0' || seoAllow === 'no') {
    return true;
  }

  const railwayEnvName = (
    cleanEnv(env.RAILWAY_ENVIRONMENT_NAME) ||
    cleanEnv(env.RAILWAY_ENVIRONMENT) ||
    cleanEnv(env.APP_ENV)
  ).toLowerCase();
  if (
    railwayEnvName === 'staging' ||
    railwayEnvName === 'preview' ||
    railwayEnvName === 'development' ||
    railwayEnvName === 'dev' ||
    railwayEnvName === 'test' ||
    railwayEnvName === 'qa'
  ) {
    return true;
  }

  if (cleanEnv(env.NODE_ENV).toLowerCase() !== 'production') {
    return true;
  }

  const allowRailwaySubdomain = seoAllow === 'true';
  const appUrlRaw = cleanEnv(env.APP_URL);
  const appUrlHost = appUrlRaw && isValidHttpUrl(appUrlRaw) ? extractHostname(appUrlRaw) : '';
  const reqHost = extractHostname(requestHost);

  if (appUrlHost && isNonProdOrStagingHost(appUrlHost, allowRailwaySubdomain)) {
    return true;
  }
  if (reqHost && isNonProdOrStagingHost(reqHost, allowRailwaySubdomain)) {
    return true;
  }

  return false;
}

export function normalizeRoutePath(pathname: string): string {
  const withoutQuery = (pathname || '/').split('?')[0].split('#')[0].trim().toLowerCase();
  if (!withoutQuery || withoutQuery === '/') return '/';
  const collapsed = withoutQuery.replace(/\/+$/, '');
  return collapsed || '/';
}

export function isPrivateRoutePath(pathname: string): boolean {
  const clean = normalizeRoutePath(pathname);
  return PRIVATE_ROUTE_PREFIXES.some(
    (prefix) => clean === prefix || clean.startsWith(`${prefix}/`)
  );
}

export function isPublicIndexablePath(pathname: string): boolean {
  const clean = normalizeRoutePath(pathname);
  if (clean === '/') return true;
  return PUBLIC_INDEXABLE_PREFIXES.some(
    (prefix) => clean === prefix || clean.startsWith(`${prefix}/`)
  );
}

export function resolveRobotsPolicy(
  pathname: string,
  requestHost?: string | null,
  env: NodeJS.ProcessEnv = process.env
): RobotsPolicy {
  if (isStagingEnvironment(requestHost, env)) {
    return 'noindex, nofollow, noarchive';
  }
  if (isPrivateRoutePath(pathname)) {
    return 'noindex, nofollow, noarchive';
  }
  if (isPublicIndexablePath(pathname)) {
    return 'index, follow';
  }
  return 'noindex, nofollow, noarchive';
}

export function injectRobotsMetaIntoHtml(html: string, policy: RobotsPolicy): string {
  const metaTag = `<meta name="robots" content="${policy}" />`;
  if (html.includes('<!-- %STORYNORA_ROBOTS_META% -->')) {
    return html.replace('<!-- %STORYNORA_ROBOTS_META% -->', metaTag);
  }
  const existingMetaRe = /<meta\s+name=["']robots["'][^>]*>/i;
  if (existingMetaRe.test(html)) {
    return html.replace(existingMetaRe, metaTag);
  }
  if (html.includes('</head>')) {
    return html.replace('</head>', `    ${metaTag}\n  </head>`);
  }
  return html;
}
