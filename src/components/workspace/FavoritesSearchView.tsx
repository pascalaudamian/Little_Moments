import { useEffect, useState } from 'react';
import { Clock, ExternalLink, Heart, Search, Trash2 } from 'lucide-react';
import type { FavoriteRecord, ResourceType, SearchResultItem } from '../../types/calendar';
import {
  fetchFavorites,
  fetchRecentlyOpened,
  searchMemories,
  toggleFavorite,
} from '../../lib/api';
import { toDateInputValue } from '../../lib/date';
import { useToast } from '../ToastContext';

interface FavoritesSearchViewProps {
  onOpenResource: (resourceType: ResourceType, resourceId: string) => void;
}

export function FavoritesSearchView({ onOpenResource }: FavoritesSearchViewProps) {
  const { notify } = useToast();
  const [query, setQuery] = useState('');
  const [resourceType, setResourceType] = useState<ResourceType | 'all'>('all');
  const [sort, setSort] = useState<'newest' | 'oldest' | 'title'>('newest');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [searching, setSearching] = useState(false);

  const [favorites, setFavorites] = useState<FavoriteRecord[]>([]);
  const [recentItems, setRecentItems] = useState<
    Array<{
      resource_type: ResourceType;
      resource_id: string;
      title: string;
      subtitle?: string;
      opened_at: string;
    }>
  >([]);
  const [loadingSaved, setLoadingSaved] = useState(true);

  const loadFavoritesAndRecent = async () => {
    setLoadingSaved(true);
    try {
      const [favRes, recRes] = await Promise.all([
        fetchFavorites(),
        fetchRecentlyOpened().catch(() => ({ items: [] })),
      ]);
      setFavorites(favRes.favorites || []);
      setRecentItems(recRes.items || []);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setLoadingSaved(false);
    }
  };

  const runSearch = async () => {
    setSearching(true);
    try {
      const res = await searchMemories({
        q: query.trim() || undefined,
        resourceType,
        from: fromDate || undefined,
        to: toDate || undefined,
        sort,
      });
      setResults(res.results || []);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    void loadFavoritesAndRecent();
    void runSearch();
  }, []);

  const handleRemoveFavorite = async (fav: FavoriteRecord) => {
    try {
      await toggleFavorite({
        resource_type: fav.resource_type,
        resource_id: fav.resource_id,
        entry_id: fav.entry_id,
        title_snapshot: fav.title_snapshot,
      });
      await loadFavoritesAndRecent();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-8">
      <div className="pb-5 border-b" style={{ borderColor: 'var(--app-border)' }}>
        <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
          Personal Archive &amp; Search
        </p>
        <h1 className="mt-1 font-serif-display text-3xl sm:text-4xl font-medium" style={{ color: 'var(--app-text)' }}>
          Favorites &amp; Memory Search
        </h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--app-muted)' }}>
          Search across your accessible calendars, memory walls, milestones, and unlocked capsules, or revisit your saved favorites.
        </p>
      </div>

      {/* Permission-gated Search Controls */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch();
        }}
        className="app-card p-5 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--app-muted)' }} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search titles, stories, captions, or locations..."
              className="app-input w-full min-h-[44px] pl-10 pr-3.5 py-2 text-base sm:text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <select
              value={resourceType}
              onChange={(e) => setResourceType(e.target.value as ResourceType | 'all')}
              className="app-input w-full min-h-[44px] px-3 py-2 text-base sm:text-xs"
            >
              <option value="all">All Types</option>
              <option value="calendar">Advent Calendars</option>
              <option value="memory_wall">Memory Walls</option>
              <option value="experience">Milestones &amp; Capsules</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <input
              type="date"
              aria-label="From date"
              value={toDateInputValue(fromDate)}
              onChange={(e) => setFromDate(e.target.value)}
              className="app-input w-full min-h-[44px] px-3 py-2 text-base sm:text-xs"
            />
          </div>
          <div className="md:col-span-2">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as 'newest' | 'oldest' | 'title')}
              className="app-input w-full min-h-[44px] px-3 py-2 text-base sm:text-xs"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="title">Title A–Z</option>
            </select>
          </div>
          <div className="md:col-span-1">
            <button
              type="submit"
              disabled={searching}
              className="app-btn-primary w-full min-h-[44px] px-3 py-2 text-xs font-medium"
            >
              {searching ? '...' : 'Go'}
            </button>
          </div>
        </div>

        <div className="space-y-2 pt-2">
          <p className="text-xs font-medium" style={{ color: 'var(--app-muted)' }}>
            {results.length} accessible result{results.length === 1 ? '' : 's'}
          </p>
          {results.length === 0 ? (
            <p className="text-xs py-4 text-center" style={{ color: 'var(--app-muted)' }}>
              No matching memories found across your accessible collections.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-96 overflow-y-auto pr-1">
              {results.slice(0, 24).map((item, idx) => (
                <button
                  key={`${item.resource_id}-${item.entry_id || idx}`}
                  type="button"
                  onClick={() => onOpenResource(item.resource_type, item.resource_id)}
                  className="rounded-xl border p-3.5 text-left flex items-start justify-between gap-3 transition-colors hover:opacity-90"
                  style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
                      {item.resource_title} · {item.resource_type.replace('_', ' ')}
                    </p>
                    <p className="text-sm font-medium truncate" style={{ color: 'var(--app-text)' }}>
                      {item.title}
                    </p>
                    {item.description && (
                      <p className="text-xs line-clamp-2" style={{ color: 'var(--app-muted)' }}>
                        {item.description}
                      </p>
                    )}
                    {item.date && (
                      <p className="text-[11px] tabular-nums" style={{ color: 'var(--app-muted)' }}>
                        {item.date.slice(0, 10)}
                      </p>
                    )}
                  </div>
                  <ExternalLink className="w-4 h-4 shrink-0 mt-1" style={{ color: 'var(--app-primary)' }} />
                </button>
              ))}
            </div>
          )}
        </div>
      </form>

      {/* Favorites + Recently Opened */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 app-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Heart className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
            <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
              Saved Favorites ({favorites.length})
            </h2>
          </div>
          {loadingSaved ? (
            <p className="text-xs" style={{ color: 'var(--app-muted)' }}>Loading favorites...</p>
          ) : favorites.length === 0 ? (
            <p className="text-xs py-6 text-center" style={{ color: 'var(--app-muted)' }}>
              Tap the heart icon on any Memory Wall entry, Milestone, or Keepsake to save it here.
            </p>
          ) : (
            <div className="space-y-2.5">
              {favorites.map((fav) => (
                <div
                  key={fav.id}
                  className="rounded-xl border p-3.5 flex flex-col min-[420px]:flex-row min-[420px]:items-center justify-between gap-3"
                  style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate" style={{ color: 'var(--app-text)' }}>
                      {fav.title_snapshot}
                    </p>
                    <p className="text-xs truncate" style={{ color: 'var(--app-muted)' }}>
                      {fav.subtitle_snapshot || fav.resource_type.replace('_', ' ')}
                    </p>
                  </div>
                  <div className="app-btn-row w-full min-[420px]:w-auto shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenResource(fav.resource_type, fav.resource_id)}
                      className="app-btn-secondary flex-1 min-[420px]:flex-initial min-h-[44px] sm:min-h-[36px] px-3 py-1 text-xs font-medium"
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRemoveFavorite(fav)}
                      aria-label="Remove favorite"
                      className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-lg border flex items-center justify-center"
                      style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 app-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
            <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
              Recently Opened
            </h2>
          </div>
          {recentItems.length === 0 ? (
            <p className="text-xs py-6 text-center" style={{ color: 'var(--app-muted)' }}>
              Experiences and walls you open will appear here for quick access.
            </p>
          ) : (
            <div className="space-y-2.5">
              {recentItems.map((item) => (
                <button
                  key={`${item.resource_type}-${item.resource_id}`}
                  type="button"
                  onClick={() => onOpenResource(item.resource_type, item.resource_id)}
                  className="w-full rounded-xl border p-3.5 text-left flex items-center justify-between gap-3 hover:opacity-90"
                  style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate" style={{ color: 'var(--app-text)' }}>
                      {item.title}
                    </p>
                    <p className="text-xs truncate" style={{ color: 'var(--app-muted)' }}>
                      {item.subtitle || item.resource_type.replace('_', ' ')}
                    </p>
                  </div>
                  <span className="text-[11px] tabular-nums shrink-0" style={{ color: 'var(--app-muted)' }}>
                    {item.opened_at.slice(0, 10)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
