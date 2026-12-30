import { useState } from 'react';
import { ArrowRight, History, Menu, Sparkles, X } from 'lucide-react';
import { BriefReadyLogo } from './BrandGraphics';

export default function Navbar({
  health,
  savedCount = 0,
  onOpenSaved,
  onJumpToWorkspace,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isOnline = health?.status === 'ok';

  return (
    <header className="no-print sticky top-0 z-40 px-4 pt-3 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl items-center justify-between rounded-2xl border border-[#E6E1D6] bg-white/95 px-4 py-2.5 shadow-[0_8px_28px_rgba(25,34,49,0.06)] backdrop-blur-md sm:px-6">
        {/* Brand */}
        <a href="#top" className="flex items-center gap-2.5 group">
          <BriefReadyLogo className="h-8 w-8 transition-transform duration-200 group-hover:scale-105" />
          <div className="leading-none">
            <span className="font-serif text-lg font-bold tracking-tight text-[#192231]">
              BriefReady
            </span>
            <span className="mt-0.5 block text-[9px] font-semibold uppercase tracking-[0.18em] text-[#7D828B]">
              Quote. Verify. Scope.
            </span>
          </div>
        </a>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[#4A505C]">
          <a href="#how-it-works" className="hover:text-[#192231] transition-colors">
            How It Works
          </a>
          <a href="#dashboard" className="hover:text-[#192231] transition-colors">
            Dashboard
          </a>
          <button
            type="button"
            onClick={onOpenSaved}
            className="inline-flex items-center gap-1.5 hover:text-[#192231] transition-colors"
          >
            <History className="h-3.5 w-3.5 text-[#AC8E4C]" aria-hidden="true" />
            <span>Projects</span>
            {savedCount > 0 && (
              <span className="rounded-full bg-[#F4F2ED] border border-[#E4DFD5] px-1.5 py-0.5 text-[11px] font-semibold text-[#192231]">
                {savedCount}
              </span>
            )}
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E6E1D6] bg-[#FAF9F6] px-2.5 py-0.5 text-[11px] font-medium text-[#575B63]">
            <Sparkles className="h-3 w-3 text-[#AC8E4C]" aria-hidden="true" />
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isOnline ? 'bg-emerald-500' : 'bg-[#AC8E4C]'
              }`}
            />
            {isOnline ? 'Ready' : health?.status === 'offline' ? 'Offline' : 'Connecting'}
          </span>
        </nav>

        {/* Desktop CTA */}
        <div className="hidden md:flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenSaved}
            className="text-[13px] font-medium text-[#192231] hover:text-[#AC8E4C] transition-colors px-2 py-1"
          >
            Saved Briefs
          </button>
          <button
            type="button"
            onClick={onJumpToWorkspace}
            className="btn-primary !rounded-lg !py-2 !px-4 text-xs sm:text-[13px]"
          >
            <span>Analyse Free</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden rounded-lg border border-[#E6E1D6] bg-[#FAF9F6] p-2 text-[#192231] hover:bg-[#F4F2ED]"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden mx-auto mt-2 max-w-6xl rounded-2xl border border-[#E6E1D6] bg-white px-4 py-4 shadow-xl space-y-2 animate-fade-in-up">
          <a
            href="#how-it-works"
            onClick={() => setMobileOpen(false)}
            className="block rounded-lg px-3 py-2 text-sm font-medium text-[#192231] hover:bg-[#F4F2ED]"
          >
            How It Works
          </a>
          <a
            href="#dashboard"
            onClick={() => setMobileOpen(false)}
            className="block rounded-lg px-3 py-2 text-sm font-medium text-[#192231] hover:bg-[#F4F2ED]"
          >
            Dashboard
          </a>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenSaved();
            }}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-[#192231] hover:bg-[#F4F2ED]"
          >
            <span className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#AC8E4C]" aria-hidden="true" />
              Projects
            </span>
            {savedCount > 0 && (
              <span className="rounded-full bg-[#F4F2ED] px-2 py-0.5 text-xs text-[#192231]">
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
            <span>Analyse Free</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </header>
  );
}
