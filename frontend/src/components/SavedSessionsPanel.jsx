import { Clock, Database, Trash2, X } from 'lucide-react';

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
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="saved-sessions-title"
    >
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-blue-600" aria-hidden="true" />
            <h2 id="saved-sessions-title" className="text-base font-semibold text-slate-900">
              Saved SQLite Scoping Briefs
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved briefs panel"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {isLoading ? (
            <p className="py-8 text-center text-sm text-slate-500">Loading saved briefs...</p>
          ) : sessions.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
              No saved scoping sessions in SQLite yet. Analyse a client request with &ldquo;Save
              session to local SQLite workspace&rdquo; checked.
            </div>
          ) : (
            sessions.map((item) => {
              const isActive = item.id === activeId;
              return (
                <div
                  key={item.id}
                  className={`rounded-lg border p-3.5 transition ${
                    isActive
                      ? 'border-blue-500 bg-blue-50/40'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectSession(item.id)}
                      className="flex-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                        {item.version > 1 && (
                          <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-800">
                            v{item.version}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600">{item.snippet}</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSession(item.id)}
                      aria-label={`Delete ${item.title}`}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-800">
                        {item.confirmed_count} CONFIRMED
                      </span>
                      <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-800">
                        {item.unclear_count} UNCLEAR
                      </span>
                      <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-800">
                        {item.missing_count} MISSING
                      </span>
                      {item.risk_count > 0 && (
                        <span className="rounded bg-rose-100 px-1.5 py-0.5 text-rose-900">
                          {item.risk_count} RISK
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {new Date(item.updated_at).toLocaleDateString()}
                    </span>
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
