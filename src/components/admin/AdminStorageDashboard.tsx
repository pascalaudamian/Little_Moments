import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HardDrive,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  fetchAdminStorageOverview,
  fetchAdminStorageUsers,
  triggerAdminStorageReconcile,
} from '../../lib/api';
import {
  formatStorageBytes,
  formatStoragePercent,
  getStorageStatusPresentation,
} from '../../lib/storageFormat';
import type {
  AdminStorageOverview,
  AdminStorageUserRow,
  StorageReconciliationReport,
} from '../../types/calendar';

type UserStorageFilter = 'all' | 'near_quota' | 'over_quota' | 'active';

const PAGE_SIZE = 20;

export function AdminStorageDashboard() {
  const [overview, setOverview] = useState<AdminStorageOverview | null>(null);
  const [users, setUsers] = useState<AdminStorageUserRow[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [filter, setFilter] = useState<UserStorageFilter>('all');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(0);

  const [loadingOverview, setLoadingOverview] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reconciling, setReconciling] = useState(false);
  const [auditReport, setAuditReport] = useState<StorageReconciliationReport | null>(null);

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    setError(null);
    try {
      const res = await fetchAdminStorageOverview();
      setOverview(res.overview);
    } catch (err) {
      setError((err as Error).message || 'Unable to load platform storage overview.');
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const res = await fetchAdminStorageUsers({
        filter,
        search: searchQuery,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      setUsers(res.users);
      setTotalUsers(res.total);
    } catch (err) {
      setError((err as Error).message || 'Unable to load user storage table.');
    } finally {
      setLoadingUsers(false);
    }
  }, [filter, page, searchQuery]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(0);
      setSearchQuery(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const handleRunDryRunAudit = async () => {
    setReconciling(true);
    setError(null);
    try {
      const res = await triggerAdminStorageReconcile({
        dryRun: true,
        verifyStorage: true,
        backfillFromInventory: true,
      });
      setAuditReport(res.report);
      await loadOverview();
    } catch (err) {
      setError((err as Error).message || 'Storage audit check failed.');
    } finally {
      setReconciling(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalUsers / PAGE_SIZE));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div
        className="pb-5 border-b flex flex-col lg:flex-row lg:items-end justify-between gap-4"
        style={{ borderColor: 'var(--app-border)' }}
      >
        <div>
          <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
            Platform Administration · Storage Governance
          </p>
          <h1
            className="mt-1 font-serif-display text-3xl sm:text-4xl font-medium"
            style={{ color: 'var(--app-text)' }}
          >
            Storage &amp; User Quotas
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--app-muted)' }}>
            Monitor platform media consumption, per-user 1.00 GB quota compliance, and storage reconciliation health.
          </p>
        </div>

        <div className="app-btn-row self-start lg:self-auto">
          <button
            type="button"
            onClick={() => void handleRunDryRunAudit()}
            disabled={reconciling}
            className="app-btn-secondary min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs font-medium flex items-center gap-2 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
            <span>{reconciling ? 'Auditing Storage...' : 'Run Dry-Run Audit'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void loadOverview();
              void loadUsers();
            }}
            disabled={loadingOverview || loadingUsers}
            className="app-btn-primary min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs font-medium flex items-center gap-2 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview || loadingUsers ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          className="rounded-xl border px-4 py-3 text-xs text-rose-800 flex items-center gap-2"
          style={{
            backgroundColor: 'rgba(220, 38, 38, 0.08)',
            borderColor: 'rgba(220, 38, 38, 0.28)',
          }}
        >
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Strip */}
      {loadingOverview && !overview ? (
        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="app-card p-5 h-24 animate-pulse bg-black/5" />
          ))}
        </div>
      ) : overview ? (
        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="app-card p-5">
            <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
              Total Storage Used
            </p>
            <p className="mt-2 font-serif-display text-3xl font-medium tabular-nums" style={{ color: 'var(--app-text)' }}>
              {formatStorageBytes(overview.totalStorageUsedBytes)}
            </p>
            <p className="mt-1 text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
              {overview.activeTrackedObjectsCount} active files
            </p>
          </div>

          <div className="app-card p-5">
            <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
              Registered Accounts
            </p>
            <p className="mt-2 font-serif-display text-3xl font-medium tabular-nums" style={{ color: 'var(--app-text)' }}>
              {overview.totalAccounts}
            </p>
            <p className="mt-1 text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
              Avg {formatStorageBytes(overview.averageUsedBytes)} · {formatStorageBytes(overview.defaultQuotaBytes)} quota
            </p>
          </div>

          <div className="app-card p-5">
            <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
              Near Quota (&ge; 75%)
            </p>
            <p className="mt-2 font-serif-display text-3xl font-medium tabular-nums" style={{ color: '#92400E' }}>
              {overview.nearQuotaUsersCount}
            </p>
            <p className="mt-1 text-xs" style={{ color: 'var(--app-muted)' }}>
              Accounts approaching limit
            </p>
          </div>

          <div className="app-card p-5">
            <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
              Over Quota (&gt; 100%)
            </p>
            <p className="mt-2 font-serif-display text-3xl font-medium tabular-nums" style={{ color: '#991B1B' }}>
              {overview.overQuotaUsersCount}
            </p>
            <p className="mt-1 text-xs" style={{ color: 'var(--app-muted)' }}>
              Uploads blocked until freed
            </p>
          </div>
        </div>
      ) : null}

      {/* Platform Breakdown & Reconciliation Status */}
      {overview && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 app-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <HardDrive className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
              <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                Platform Media Footprint
              </h2>
            </div>
            <div className="divide-y text-xs" style={{ borderColor: 'var(--app-border)' }}>
              {[
                { label: 'Images & Derivatives', value: overview.breakdown.imagesBytes },
                { label: 'Videos', value: overview.breakdown.videosBytes },
                { label: 'Voice & Background Audio', value: overview.breakdown.audioBytes },
                { label: 'PDF & Documents', value: overview.breakdown.documentsBytes },
                { label: 'Other Tracked Assets', value: overview.breakdown.otherBytes },
              ].map((row) => (
                <div
                  key={row.label}
                  className="py-2 flex items-center justify-between gap-3"
                  style={{ borderColor: 'var(--app-border)' }}
                >
                  <span style={{ color: 'var(--app-text)' }}>{row.label}</span>
                  <span className="font-medium tabular-nums" style={{ color: 'var(--app-text)' }}>
                    {formatStorageBytes(row.value)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 app-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
                <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                  Reconciliation Health
                </h2>
              </div>
              {overview.lastReconciliation && (
                <span className="text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
                  {overview.lastReconciliation.createdAt.slice(0, 16).replace('T', ' ')}
                </span>
              )}
            </div>

            {auditReport ? (
              <div className="space-y-2 text-xs">
                <p className="font-medium text-emerald-800 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Dry-run audit completed (no live balances modified)</span>
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 tabular-nums pt-1">
                  <div>
                    <span style={{ color: 'var(--app-muted)' }}>Objects Scanned</span>
                    <p className="font-medium" style={{ color: 'var(--app-text)' }}>{auditReport.scannedObjects}</p>
                  </div>
                  <div>
                    <span style={{ color: 'var(--app-muted)' }}>Users With Drift</span>
                    <p className="font-medium" style={{ color: 'var(--app-text)' }}>{auditReport.usersUpdated}</p>
                  </div>
                  <div>
                    <span style={{ color: 'var(--app-muted)' }}>Missing Files</span>
                    <p className="font-medium" style={{ color: 'var(--app-text)' }}>{auditReport.missingObjectsCount}</p>
                  </div>
                  <div>
                    <span style={{ color: 'var(--app-muted)' }}>Untracked Files</span>
                    <p className="font-medium" style={{ color: 'var(--app-text)' }}>{auditReport.untrackedObjectsCount}</p>
                  </div>
                  <div>
                    <span style={{ color: 'var(--app-muted)' }}>Size Mismatches</span>
                    <p className="font-medium" style={{ color: 'var(--app-text)' }}>{auditReport.sizeMismatchesCount}</p>
                  </div>
                  <div>
                    <span style={{ color: 'var(--app-muted)' }}>Unknown Owner</span>
                    <p className="font-medium" style={{ color: 'var(--app-text)' }}>{auditReport.unknownOwnerCount}</p>
                  </div>
                </div>
              </div>
            ) : overview.lastReconciliation ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs tabular-nums pt-1">
                <div>
                  <span style={{ color: 'var(--app-muted)' }}>Last Mode</span>
                  <p className="font-medium capitalize" style={{ color: 'var(--app-text)' }}>
                    {overview.lastReconciliation.mode.replace('_', ' ')}
                  </p>
                </div>
                <div>
                  <span style={{ color: 'var(--app-muted)' }}>Scanned Objects</span>
                  <p className="font-medium" style={{ color: 'var(--app-text)' }}>
                    {overview.lastReconciliation.scannedObjects}
                  </p>
                </div>
                <div>
                  <span style={{ color: 'var(--app-muted)' }}>Users Updated</span>
                  <p className="font-medium" style={{ color: 'var(--app-text)' }}>
                    {overview.lastReconciliation.usersUpdated}
                  </p>
                </div>
                <div>
                  <span style={{ color: 'var(--app-muted)' }}>Missing Objects</span>
                  <p className="font-medium" style={{ color: 'var(--app-text)' }}>
                    {overview.lastReconciliation.missingObjectsCount}
                  </p>
                </div>
                <div>
                  <span style={{ color: 'var(--app-muted)' }}>Untracked Objects</span>
                  <p className="font-medium" style={{ color: 'var(--app-text)' }}>
                    {overview.lastReconciliation.untrackedObjectsCount}
                  </p>
                </div>
                <div>
                  <span style={{ color: 'var(--app-muted)' }}>Unknown Owners</span>
                  <p className="font-medium" style={{ color: 'var(--app-text)' }}>
                    {overview.lastReconciliation.unknownOwnerCount}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs py-3" style={{ color: 'var(--app-muted)' }}>
                No reconciliation audit recorded yet. Use Run Dry-Run Audit above to inspect tracked media and storage consistency safely.
              </p>
            )}
          </div>
        </div>
      )}

      {/* User Storage Table */}
      <div className="app-card p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="app-scroll-row sm:flex-wrap max-w-full gap-1 p-1 rounded-lg border" style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}>
            {(
              [
                { id: 'all', label: 'All Users' },
                { id: 'near_quota', label: 'Near Quota' },
                { id: 'over_quota', label: 'Over Quota' },
                { id: 'active', label: 'Active Usage' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setFilter(opt.id);
                  setPage(0);
                }}
                className="min-h-[44px] sm:min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: filter === opt.id ? 'var(--app-surface)' : 'transparent',
                  color: filter === opt.id ? 'var(--app-primary)' : 'var(--app-muted)',
                  boxShadow: filter === opt.id ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search
              className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--app-muted)' }}
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search user name or email..."
              aria-label="Search storage users"
              className="app-input w-full min-h-[44px] sm:min-h-[38px] pl-9 pr-3 py-1.5 text-base sm:text-xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}>
                <th className="py-2.5 pr-3 font-medium">User</th>
                <th className="py-2.5 px-3 font-medium text-right">Used</th>
                <th className="py-2.5 px-3 font-medium text-right">Quota</th>
                <th className="py-2.5 px-3 font-medium text-right">Remaining</th>
                <th className="py-2.5 px-3 font-medium text-right">Usage</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 pl-3 font-medium text-right">Media Mix</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
              {loadingUsers && users.length === 0 ? (
                [0, 1, 2, 3].map((idx) => (
                  <tr key={idx}>
                    <td colSpan={7} className="py-3">
                      <div className="h-5 rounded bg-black/5 animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center" style={{ color: 'var(--app-muted)' }}>
                    No matching user accounts found for this filter.
                  </td>
                </tr>
              ) : (
                users.map((row) => {
                  const status = getStorageStatusPresentation(row.warningLevel, row.remainingBytes);
                  return (
                    <tr
                      key={row.userId}
                      className="hover:bg-black/[0.02] transition-colors"
                      style={{ borderColor: 'var(--app-border)' }}
                    >
                      <td className="py-2.5 pr-3">
                        <p className="font-medium truncate max-w-[210px]" style={{ color: 'var(--app-text)' }}>
                          {row.fullName || 'Family Creator'}
                        </p>
                        <p className="text-[11px] truncate max-w-[210px]" style={{ color: 'var(--app-muted)' }}>
                          {row.email}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums font-medium" style={{ color: 'var(--app-text)' }}>
                        {formatStorageBytes(row.usedBytes)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums" style={{ color: 'var(--app-muted)' }}>
                        {formatStorageBytes(row.quotaBytes)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums" style={{ color: 'var(--app-text)' }}>
                        {formatStorageBytes(row.remainingBytes)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        <div className="inline-flex flex-col items-end gap-1 min-w-[76px]">
                          <span className="font-medium" style={{ color: 'var(--app-text)' }}>
                            {formatStoragePercent(row.percentUsed)}
                          </span>
                          <div className="w-16 h-1.5 rounded-full overflow-hidden bg-black/10">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(100, Math.max(0, row.percentUsed))}%`,
                                backgroundColor: status.barColor,
                              }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className="inline-flex items-center gap-1 font-medium"
                          style={{ color: status.textColor }}
                        >
                          {status.level === 'normal' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          ) : status.level === 'exceeded' ? (
                            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{status.label}</span>
                        </span>
                      </td>
                      <td className="py-2.5 pl-3 text-right tabular-nums whitespace-nowrap" style={{ color: 'var(--app-muted)' }}>
                        Img {formatStorageBytes(row.breakdown.imagesBytes)} · Vid{' '}
                        {formatStorageBytes(row.breakdown.videosBytes)} · Aud{' '}
                        {formatStorageBytes(row.breakdown.audioBytes)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div
          className="pt-3 border-t flex flex-wrap items-center justify-between gap-3 text-xs"
          style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
        >
          <span className="tabular-nums">
            Showing {totalUsers === 0 ? 0 : page * PAGE_SIZE + 1}–
            {Math.min((page + 1) * PAGE_SIZE, totalUsers)} of {totalUsers} accounts
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={page === 0 || loadingUsers}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="app-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 py-1 text-xs font-medium flex items-center gap-1 disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>
            <span className="tabular-nums">
              Page {page + 1} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page + 1 >= totalPages || loadingUsers}
              onClick={() => setPage((p) => p + 1)}
              className="app-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 py-1 text-xs font-medium flex items-center gap-1 disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
