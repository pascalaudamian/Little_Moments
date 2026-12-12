import dotenv from 'dotenv';
import { getRailwayPgPool } from '../server/pgBackend.ts';
import { reconcileStorageUsage } from '../server/storageQuota.ts';

dotenv.config({ path: ['.env.development.local', '.env'] });

function parseArgs(argv: string[]) {
  const args = new Set(argv);
  const apply = args.has('--apply');
  const dryRun = args.has('--dry-run') || !apply;
  const backfill = args.has('--backfill') || args.has('--backfill-inventory');
  const verifyStorage = !args.has('--no-verify-storage');
  const confirmProduction = args.has('--confirm-production');
  return { dryRun, backfill, verifyStorage, confirmProduction };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const isProd = (process.env.NODE_ENV || '').toLowerCase() === 'production';

  if (!opts.dryRun && isProd && !opts.confirmProduction) {
    console.error(
      'Refusing to apply storage reconciliation in production without --confirm-production.'
    );
    process.exitCode = 1;
    return;
  }

  console.log(
    `[storage:reconcile] Running in ${opts.dryRun ? 'DRY-RUN' : 'APPLY'} mode (backfill=${opts.backfill}, verifyStorage=${opts.verifyStorage})...`
  );

  const report = await reconcileStorageUsage({
    dryRun: opts.dryRun,
    verifyStorage: opts.verifyStorage,
    backfillFromInventory: opts.backfill,
    confirmProduction: opts.confirmProduction,
    triggeredBy: 'cli:reconcile-storage',
  });

  console.log(JSON.stringify(report, null, 2));
}

main()
  .catch((err) => {
    console.error('[storage:reconcile] Failed:', (err as Error).message || err);
    process.exitCode = 1;
  })
  .finally(async () => {
    const pool = getRailwayPgPool();
    if (pool) {
      await pool.end().catch(() => {});
    }
  });
