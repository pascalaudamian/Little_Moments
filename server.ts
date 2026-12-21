import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createApiApp } from './server/app.ts';
import { createCompressionMiddleware } from './server/compression.ts';
import { closeRailwayPgPool } from './server/pgBackend.ts';
import { renderPublicRouteMetadataHtml, renderShareRouteHtml } from './server/shareMeta.ts';

function resolveCliArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  const eq = process.argv.find((arg) => arg.startsWith(`${flag}=`));
  return eq ? eq.slice(flag.length + 1) : undefined;
}

const PORT = Number(resolveCliArg('--port') || process.env.PORT || 3000);
const HOST = resolveCliArg('--host') || '0.0.0.0';

async function startServer(): Promise<void> {
  const rootApp = express();
  const httpServer = http.createServer(rootApp);

  rootApp.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)');
    const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
    if (process.env.NODE_ENV === 'production' && (req.secure || forwardedProto === 'https')) {
      res.setHeader('Strict-Transport-Security', 'max-age=63072000');
    }
    next();
  });

  rootApp.use(createCompressionMiddleware());

  let ready = false;
  let initError: Error | null = null;

  let resolveInit!: () => void;
  const initPromise = new Promise<void>((resolve) => {
    resolveInit = resolve;
  });

  // Gate incoming requests until Express API + Vite/static middleware are mounted
  rootApp.use(async (req, res, next) => {
    if (!ready) {
      if (req.path === '/api/health') {
        res.json({ ok: true, starting: true });
        return;
      }
      await initPromise;
      if (initError) {
        res.status(500).send('Server failed to initialize.');
        return;
      }
    }
    next();
  });

  // Bind HTTP port immediately so dev server readiness checks succeed fast
  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(PORT, HOST, () => {
      httpServer.removeListener('error', reject);
      console.log(`STORYNORA server running on http://${HOST}:${PORT}`);
      resolve();
    });
  });

  try {
    const apiApp = await createApiApp();
    rootApp.use(apiApp);

    const isProd = process.env.NODE_ENV === 'production';
    const resolvePublicOrDistFile = (filename: string): string | null => {
      const candidates = isProd
        ? [path.resolve(process.cwd(), 'dist', filename), path.resolve(process.cwd(), 'public', filename)]
        : [path.resolve(process.cwd(), 'public', filename)];
      for (const candidate of candidates) {
        if (fs.existsSync(candidate)) {
          return candidate;
        }
      }
      return null;
    };

    rootApp.get('/manifest.webmanifest', (_req, res, next) => {
      const file = resolvePublicOrDistFile('manifest.webmanifest');
      if (!file) {
        next();
        return;
      }
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
      res.sendFile(file);
    });

    rootApp.get('/sw.js', (_req, res, next) => {
      const file = resolvePublicOrDistFile('sw.js');
      if (!file) {
        next();
        return;
      }
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Service-Worker-Allowed', '/');
      res.sendFile(file);
    });

    rootApp.get('/offline.html', (_req, res, next) => {
      const file = resolvePublicOrDistFile('offline.html');
      if (!file) {
        next();
        return;
      }
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.sendFile(file);
    });

    if (!isProd) {
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          allowedHosts: true,
          hmr: false,
          ws: false,
          watch: process.env.DISABLE_HMR === 'true' ? null : {},
        },
        appType: 'spa',
      });
      const devTransform = (url: string, html: string) => vite.transformIndexHtml(url, html);
      rootApp.get('/share/:token', async (req, res, next) => {
        try {
          const rawTemplate = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
          await renderShareRouteHtml(req, res, rawTemplate, devTransform);
        } catch (err) {
          next(err);
        }
      });
      rootApp.get(['/', '/demos', '/demo/:slug', '/wedding-share/:token'], async (req, res, next) => {
        try {
          const rawTemplate = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
          await renderPublicRouteMetadataHtml(req, res, rawTemplate, devTransform);
        } catch (err) {
          next(err);
        }
      });
      rootApp.use(vite.middlewares);
    } else {
      const distDir = path.resolve(process.cwd(), 'dist');
      const indexFile = path.join(distDir, 'index.html');
      let cachedIndexHtml: string | null = null;
      const loadProdIndexHtml = (): string | null => {
        if (!fs.existsSync(indexFile)) return null;
        if (cachedIndexHtml === null) {
          cachedIndexHtml = fs.readFileSync(indexFile, 'utf8');
        }
        return cachedIndexHtml;
      };
      rootApp.get('/share/:token', async (req, res, next) => {
        try {
          const html = loadProdIndexHtml();
          if (!html) {
            res.status(500).send('Application bundle missing. Run npm run build first.');
            return;
          }
          await renderShareRouteHtml(req, res, html);
        } catch (err) {
          next(err);
        }
      });
      rootApp.get(['/', '/demos', '/demo/:slug', '/wedding-share/:token'], async (req, res, next) => {
        try {
          const html = loadProdIndexHtml();
          if (!html) {
            res.status(500).send('Application bundle missing. Run npm run build first.');
            return;
          }
          await renderPublicRouteMetadataHtml(req, res, html);
        } catch (err) {
          next(err);
        }
      });
      // Android App Links verification file. Dot-directory, so serve it explicitly;
      // the static middleware ignores dotfiles and the SPA fallback would return HTML.
      rootApp.get('/.well-known/assetlinks.json', (_req, res, next) => {
        res.sendFile(
          path.join(distDir, '.well-known', 'assetlinks.json'),
          { dotfiles: 'allow', headers: { 'Content-Type': 'application/json' } },
          (err) => {
            if (err) next(err);
          }
        );
      });
      rootApp.use(
        express.static(distDir, {
          index: false,
          setHeaders: (res, filePath) => {
            const isHashedAsset =
              filePath.includes(`${path.sep}assets${path.sep}`) &&
              /-[A-Za-z0-9_-]{8,}\.(?:m?js|css|woff2?|png|svg|jpe?g|webp|avif)$/i.test(filePath);
            if (isHashedAsset) {
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            } else if (/\.(?:webp|avif|png|svg|jpe?g|woff2?)$/i.test(filePath)) {
              res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=60');
            } else {
              res.setHeader('Cache-Control', 'no-cache, max-age=0');
            }
          },
        })
      );
      rootApp.get('*', async (req, res, next) => {
        try {
          const html = loadProdIndexHtml();
          if (!html) {
            res.status(500).send('Application bundle missing. Run npm run build first.');
            return;
          }
          res.setHeader('Cache-Control', 'private, no-store, max-age=0');
          await renderPublicRouteMetadataHtml(req, res, html);
        } catch (err) {
          next(err);
        }
      });
    }

    const shutdown = () => {
      httpServer.close(() => {
        void closeRailwayPgPool().finally(() => process.exit(0));
      });
      setTimeout(() => {
        void closeRailwayPgPool().finally(() => process.exit(0));
      }, 1500).unref();
    };
    process.once('SIGTERM', shutdown);
    process.once('SIGINT', shutdown);

    ready = true;
    resolveInit();
  } catch (err) {
    initError = err as Error;
    resolveInit();
    console.error('Failed to initialize server middleware:', err);
    process.exit(1);
  }
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
