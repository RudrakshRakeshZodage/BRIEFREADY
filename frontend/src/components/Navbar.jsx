import { useState } from 'react';
import { FileCheck2, FolderKanban, LayoutDashboard, Menu, Plus, X } from 'lucide-react';

export default function Navbar({
  health,
  savedCount = 0,
  onOpenSaved,
  onJumpToWorkspace,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isOnline = health?.status === 'ok';

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[#BEAF92]/30 bg-[#FAF8F5]/85 backdrop-blur-2xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Brand */}
        <a href="#top" className="flex items-center gap-3 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#252B37] text-white shadow-sm transition-transform duration-200 group-hover:scale-105">
            <FileCheck2 className="h-5 w-5" />
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-base font-bold tracking-tight text-[#252B37]">BriefReady</span>
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#BEAF92]/40 bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-[#5e636b]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isOnline ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-amber-400'
                }`}
              />
              {isOnline ? 'Online' : 'Connecting'}
            </span>
          </div>
        </a>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1.5">
          <a
            href="#dashboard"
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#5e636b] hover:bg-[#BEAF92]/15 hover:text-[#252B37] transition-colors"
          >
            <LayoutDashboard className="h-4 w-4 text-[#8C7A5B]" />
            <span>Dashboard</span>
          </a>
          <button
            type="button"
            onClick={onOpenSaved}
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#5e636b] hover:bg-[#BEAF92]/15 hover:text-[#252B37] transition-colors"
          >
            <FolderKanban className="h-4 w-4 text-[#8C7A5B]" />
            <span>Projects</span>
            {savedCount > 0 && (
              <span className="rounded-full bg-[#8C7A5B]/15 border border-[#8C7A5B]/30 px-2 py-0.5 text-xs font-semibold text-[#252B37]">
                {savedCount}
              </span>
            )}
          </button>
        </nav>

        {/* Desktop CTA */}
        <div className="hidden md:flex items-center gap-3">
          <button
            type="button"
            onClick={onJumpToWorkspace}
            className="btn-primary !py-2 !px-4 text-xs sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            New Brief
          </button>
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden rounded-lg border border-white/10 bg-white/[0.05] p-2 text-slate-200 hover:bg-white/[0.1]"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-white/10 bg-[#080F22]/95 backdrop-blur-xl px-4 py-4 space-y-2 animate-fade-in-up">
          <a
            href="#dashboard"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/[0.06]"
          >
            <LayoutDashboard className="h-4 w-4 text-slate-400" />
            Dashboard
          </a>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenSaved();
            }}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/[0.06]"
          >
            <span className="flex items-center gap-2">
              <FolderKanban className="h-4 w-4 text-cyan-400" />
              Projects
            </span>
            {savedCount > 0 && (
              <span className="rounded-full bg-indigo-500/25 px-2 py-0.5 text-xs text-indigo-200">
                {savedCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onJumpToWorkspace();
            }}
            className="btn-primary w-full mt-2"
          >
            <Plus className="h-4 w-4" />
            New Brief
          </button>
        </div>
      )}
    </header>
  );
}
