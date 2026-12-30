import { Bookmark, Clock, History, Trash2, X } from 'lucide-react';

export default function SavedSessionsPanel({
  isOpen,
  sessions,
  activeId,
  onClose,
  onSelectSession,
  onDeleteSession,
  isLoading,
}) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#192231]/40 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="saved-sessions-title"
    >
      <div className="glass-panel-elevated flex h-full w-full max-w-md flex-col border-l border-[#E6E1D6] shadow-2xl animate-fade-in-up">
        <div className="flex items-center justify-between border-b border-[#E6E1D6] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#AC8E4C]/30 bg-[#FAF6EC] text-[#AC8E4C]">
              <History className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
            </div>
            <h2 id="saved-sessions-title" className="font-serif text-base font-bold text-[#192231]">
              Project History
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close project history"
            className="rounded-lg p-1.5 text-[#5e636b] hover:bg-[#EDE7DC]/80 hover:text-[#192231] transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4 evidence-scroll">
          {isLoading ? (
            <p className="py-10 text-center text-sm text-[#5e636b]">Loading project history...</p>
          ) : sessions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E6E1D6] bg-[#FAF9F6] p-8 text-center">
              <Bookmark className="mx-auto h-6 w-6 text-[#AC8E4C] mb-2" aria-hidden="true" />
              <p className="text-sm font-medium text-[#192231]">No saved projects yet</p>
              <p className="mt-1 text-xs text-[#5e636b]">
                Analyse a client request with &ldquo;Save to SQLite&rdquo; enabled to see it here.
              </p>
            </div>
          ) : (
            sessions.map((item) => {
              const isActive = item.id === activeId;
              return (
                <div
                  key={item.id}
                  className={`glass-card rounded-xl p-3.5 ${
                    isActive ? '!border-[#AC8E4C] !bg-[#FAF6EC]' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectSession(item.id)}
                      className="flex-1 text-left group"
                    >
                      <p className="text-sm font-semibold text-[#192231] group-hover:text-[#AC8E4C] transition-colors line-clamp-1">
                        {item.title || item.project_title || 'Untitled Project'}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[#5e636b]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 text-[#AC8E4C]" aria-hidden="true" />
                          {new Date(item.created_at).toLocaleDateString()}
                        </span>
                        <span className="rounded-full bg-emerald-500/15 border border-emerald-400/25 px-2 py-0.5 text-emerald-700">
                          {item.confirmed_count} Confirmed
                        </span>
                        <span className="rounded-full bg-amber-500/15 border border-amber-400/25 px-2 py-0.5 text-amber-700">
                          {item.unclear_count} Unclear
                        </span>
                        <span className="rounded-full bg-rose-500/15 border border-rose-400/25 px-2 py-0.5 text-rose-700">
                          {item.missing_count} Missing
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteSession(item.id)}
                      aria-label={`Delete ${item.project_title || 'project'}`}
                      className="rounded-lg p-1.5 text-[#5e636b] hover:bg-rose-500/15 hover:text-rose-700 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
