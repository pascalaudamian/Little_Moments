import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');
const migration = read('supabase/migrations/021_privacy_consent_preferences.sql');
const api = read('server/app.ts');
const manager = read('src/components/CookieConsentManager.tsx');
const worker = read('public/sw.js');
const server = read('server.ts');
const vite = read('vite.config.ts');
const responsivePicture = read('src/components/ResponsivePicture.tsx');

assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.privacy_consent_preferences/);
assert.match(migration, /necessary BOOLEAN NOT NULL DEFAULT TRUE CHECK \(necessary = TRUE\)/);
assert.match(migration, /preferences BOOLEAN NOT NULL DEFAULT FALSE/);
assert.match(migration, /analytics BOOLEAN NOT NULL DEFAULT FALSE/);
assert.match(migration, /marketing BOOLEAN NOT NULL DEFAULT FALSE/);
assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
assert.match(migration, /REVOKE ALL ON TABLE public\.privacy_consent_preferences FROM PUBLIC, anon, authenticated/);
assert.doesNotMatch(migration, /DROP TABLE|TRUNCATE|DELETE FROM/i);

assert.match(api, /app\.post\('\/api\/privacy\/consent'/);
assert.match(api, /app\.use\(cookieParser\(\)\)/);
assert.match(api, /express\.json\(\{ limit: '1mb' \}\)/);
assert.match(api, /missing request verification header/);
assert.match(api, /body\?\.necessary !== true/);
assert.match(api, /req\.cookies\?\.storynora_consent_id !== consentId/);
assert.match(api, /const rateLimitKey = sha256Hex/);
assert.match(api, /\$1::uuid/);
assert.match(api, /now\(\), now\(\), NULL\)/);
assert.match(api, /public\.privacy_consent_preferences\.preferences/);
assert.match(api, /withdrawn_at = CASE/);
assert.match(api, /private, no-store, max-age=0/);
assert.match(api, /Vary', 'Cookie, Authorization/);
assert.match(api, /Cache-Control', 'private, no-store, max-age=0/);

for (const language of ['en', 'ro', 'es', 'fr']) assert.ok(manager.includes(`  ${language}: {`));
for (const option of ['Accept all', 'Reject optional', 'Customize', 'withdrawn_at']) {
  if (option !== 'withdrawn_at') assert.ok(manager.includes(option));
}
assert.match(manager, /storynora_consent_id/);
assert.match(manager, /localOnly/);
assert.match(manager, /No analytics service is active/);
assert.match(manager, /subscribeOpenCookieSettings/);
assert.match(manager, /AnimatePresence/);
assert.match(manager, /showLocalNotice = Boolean\(consent && !open && serverUnavailable\)/);
assert.doesNotMatch(manager, /aria-label=\{copy\.settings\}/);

assert.match(worker, /url\.pathname\.startsWith\('\/api\/'\)/);
assert.match(worker, /storynora-static-v(?:3|4)/);
assert.match(server, /public, max-age=31536000, immutable/);
assert.match(server, /m\?js/);
assert.match(server, /private, no-store, max-age=0/);
assert.match(server, /X-Content-Type-Options/);
assert.match(server, /Referrer-Policy/);
assert.match(server, /Strict-Transport-Security/);
assert.doesNotMatch(api, /X-Content-Type-Options/);
assert.ok(vite.includes("filter: (source) => !/\\.jpe?g$/i.test(source)"));
assert.match(responsivePicture, /width=\{imageWidth \?\? undefined\}/);
assert.match(responsivePicture, /fetchPriority=\{fetchPriority\}/);

console.log('Privacy consent, cache policy, and responsive-image safeguards passed.');
