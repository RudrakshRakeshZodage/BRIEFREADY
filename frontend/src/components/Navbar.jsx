import { Database, FileCheck2, FolderClock } from 'lucide-react';

export default function Navbar({
  health,
  savedCount,
  onOpenSaved,
  onJumpToWorkspace,
}) {
  const isHealthy = health?.status === 'ok';

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white shadow-sm">
            <FileCheck2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-slate-900">
                BriefReady
              </span>
              <span className="hidden rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 sm:inline-block">
                MVP v2
              </span>
            </div>
            <p className="hidden text-xs text-slate-500 sm:block">
              Evidence-Backed AI Project Scoping Assistant
            </p>
          </div>
        </div>

        <nav className="flex items-center gap-2 sm:gap-3" aria-label="Primary Navigation">
          <div
            className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600 md:flex"
            title={
              health
                ? `API: ${health.status} | Model: ${health.primary_model} | SQLite: ${
                    health.database_connected ? 'Connected' : 'Unavailable'
                  }`
                : 'Checking backend connectivity'
            }
          >
            <span
              className={`h-2 w-2 rounded-full ${
                health === null
                  ? 'bg-slate-400'
                  : isHealthy && health.groq_configured
                  ? 'bg-emerald-500'
                  : 'bg-amber-500'
              }`}
            />
            <Database className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>
              {health === null
                ? 'Connecting...'
                : health.database_connected
                ? 'SQLite + Groq Ready'
                : 'Degraded'}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenSaved}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <FolderClock className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <span>Saved Briefs</span>
            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-800">
              {savedCount}
            </span>
          </button>

          <button
            type="button"
            onClick={onJumpToWorkspace}
            className="inline-flex items-center rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-1"
          >
            Analyse Request
          </button>
        </nav>
      </div>
    </header>
  );
}
