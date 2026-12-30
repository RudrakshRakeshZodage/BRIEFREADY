import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Clock,
  History,
  Lock,
  Search,
  Trash2,
  X,
} from 'lucide-react';

export default function SavedSessionsPanel({
  isOpen,
  userId = 'anon',
  sessions = [],
  activeId,
  onClose,
  onSelectSession,
  onDeleteSession,
  isLoading,
}) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const customTitles = useMemo(() => {
    try {
      return JSON.parse(
        localStorage.getItem(`briefready_custom_titles_${userId || 'anon'}`) || '{}'
      );
    } catch {
      return {};
    }
  }, [userId, isOpen]);

  const filtered = useMemo(() => {
    if (!query.trim()) return sessions;
    const q = query.trim().toLowerCase();
    return sessions.filter((item) => {
      const title = (
        customTitles[item.id] ||
        item.title ||
        item.project_title ||
        ''
      ).toLowerCase();
      return title.includes(q) || (item.snippet || '').toLowerCase().includes(q);
    });
  }, [sessions, query, customTitles]);

  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      className="no-print fixed inset-0 z-50 flex justify-end bg-[#192231]/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="saved-sessions-title"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#E6E1D6] bg-[#F6F4EF] shadow-[-16px_0_48px_rgba(25,34,49,0.14)] animate-slide-in-right">
        {/* Editorial Header */}
        <div className="border-b border-[#E6E1D6] bg-white px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#AC8E4C]/35 bg-[#FAF6EC] text-[#AC8E4C]">
                <History className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#AC8E4C]">
                  Private Archive
                </p>
                <div className="flex items-center gap-2">
                  <h2
                    id="saved-sessions-title"
                    className="font-serif text-lg font-bold text-[#192231]"
                  >
                    Saved Projects
                  </h2>
                  {sessions.length > 0 && (
                    <span className="rounded-full border border-[#E6E1D6] bg-[#FAF9F6] px-2 py-0.5 text-[11px] font-mono font-semibold text-[#192231]">
                      {sessions.length}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close project history"
              className="rounded-xl border border-[#E6E1D6] bg-[#FAF9F6] p-2 text-[#575B63] hover:border-[#AC8E4C] hover:bg-white hover:text-[#192231] transition-colors"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {sessions.length > 0 && (
            <div className="relative mt-3.5">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#787C85]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter saved projects..."
                className="glass-input w-full rounded-xl pl-8 pr-3 py-2 text-xs"
              />
            </div>
          )}
        </div>

        {/* Scrollable Ivory List */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4 evidence-scroll">
          {isLoading ? (
            <div className="rounded-2xl border border-[#E6E1D6] bg-white p-8 text-center">
              <p className="text-sm text-[#575B63]">Loading your saved briefs...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D8D1C2] bg-white p-8 text-center shadow-[0_6px_20px_rgba(25,34,49,0.03)]">
              <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[#AC8E4C]/30 bg-[#FAF6EC] text-[#AC8E4C]">
                <Bookmark className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className="font-serif text-base font-bold text-[#192231]">
                {sessions.length === 0 ? 'No saved projects yet' : 'No matching projects'}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#575B63]">
                {sessions.length === 0
                  ? 'Analyse a client request with "Save to SQLite" enabled to store it privately here.'
                  : 'Try another search keyword to locate your saved brief.'}
              </p>
            </div>
          ) : (
            filtered.map((item) => {
              const isActive = item.id === activeId;
              const displayTitle =
                customTitles[item.id] || item.title || item.project_title || 'Untitled Project';
              return (
                <div
                  key={item.id}
                  className={`group rounded-2xl border p-4 transition-all ${
                    isActive
                      ? 'border-[#AC8E4C] bg-[#FAF6EC] shadow-[0_8px_24px_rgba(172,142,80,0.14)]'
                      : 'border-[#E6E1D6] bg-white hover:border-[#AC8E4C]/70 hover:shadow-[0_8px_24px_rgba(25,34,49,0.06)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectSession(item.id)}
                      className="flex-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <p className="font-serif text-sm font-bold text-[#192231] group-hover:text-[#AC8E4C] transition-colors line-clamp-1">
                          {displayTitle}
                        </p>
                        {item.version > 1 && (
                          <span className="shrink-0 rounded-full border border-[#E6E1D6] bg-[#FAF9F6] px-1.5 py-0.5 text-[10px] font-mono font-medium text-[#575B63]">
                            v{item.version}
                          </span>
                        )}
                      </div>

                      {item.snippet && (
                        <p className="mt-1 text-xs leading-relaxed text-[#575B63] line-clamp-2">
                          {item.snippet}
                        </p>
                      )}

                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#575B63]">
                        <span className="inline-flex items-center gap-1 mr-1">
                          <Clock className="h-3 w-3 text-[#AC8E4C]" aria-hidden="true" />
                          {new Date(item.created_at).toLocaleDateString()}
                        </span>
                        <span className="rounded-full bg-emerald-500/12 border border-emerald-500/25 px-2 py-0.5 font-medium text-emerald-700">
                          {item.confirmed_count} Confirmed
                        </span>
                        <span className="rounded-full bg-amber-500/12 border border-amber-500/25 px-2 py-0.5 font-medium text-amber-800">
                          {item.unclear_count} Unclear
                        </span>
                        <span className="rounded-full bg-rose-500/12 border border-rose-500/25 px-2 py-0.5 font-medium text-rose-700">
                          {item.missing_count} Missing
                        </span>
                      </div>
                    </button>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onDeleteSession(item.id)}
                        aria-label={`Delete ${displayTitle}`}
                        className="rounded-lg p-1.5 text-[#787C85] hover:bg-rose-50 hover:text-rose-700 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectSession(item.id)}
                        aria-label={`Open ${displayTitle}`}
                        className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#AC8E4C] hover:underline"
                      >
                        <span>Open</span>
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Editorial Footer */}
        <div className="flex items-center justify-between border-t border-[#E6E1D6] bg-white px-5 py-3 text-[11px] text-[#575B63]">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3 w-3 text-[#AC8E4C]" aria-hidden="true" />
            <span>Private to your account</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="font-semibold text-[#192231] hover:text-[#AC8E4C] transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
