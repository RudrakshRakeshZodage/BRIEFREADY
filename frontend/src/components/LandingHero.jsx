import { ArrowRight, Calculator, CalendarRange, CheckCircle2, FileText, FolderKanban, ShieldCheck } from 'lucide-react';

export default function LandingHero({ onStartAnalysis, onOpenProjects, onLoadRestaurantSample }) {
  return (
    <section id="top" className="no-print relative overflow-hidden border-b border-white/10">
      <div className="relative mx-auto max-w-5xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 text-center">
        <div className="relative overflow-hidden rounded-3xl border border-white/20 shadow-[0_20px_60px_rgba(2,6,23,0.55)] px-6 py-12 sm:px-12 sm:py-16">
          {/* Bright, sharp hero background image */}
          <div
            className="pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat brightness-105 contrast-105"
            style={{ backgroundImage: "url('/bg-freelance.jpg')" }}
          />
          {/* Subtle gradient scrim for crisp text readability without washing out the image */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/55 via-slate-950/40 to-slate-950/65" />

          <div className="relative z-10 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-slate-950/50 backdrop-blur-md px-3.5 py-1.5 text-xs font-medium text-white shadow-sm">
              <ShieldCheck className="h-3.5 w-3.5 text-cyan-300" />
              Built for Freelancers &amp; Small Product Teams
            </div>

            <h1 className="mx-auto max-w-3xl text-3xl font-extrabold tracking-tight text-white sm:text-5xl lg:leading-[1.12] drop-shadow-[0_2px_12px_rgba(0,0,0,0.65)]">
              Every Great Project Starts With a{' '}
              <span className="bg-gradient-to-r from-cyan-200 via-blue-300 to-indigo-200 bg-clip-text text-transparent">
                Clear Brief.
              </span>
            </h1>

            <p className="mx-auto max-w-2xl text-base text-slate-100 sm:text-lg leading-relaxed drop-shadow-[0_1px_8px_rgba(0,0,0,0.7)]">
              Turn vague client conversations into clear requirements, actionable deliverables, and professional project plans.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
              <button type="button" onClick={onStartAnalysis} className="btn-primary px-6 py-3 text-sm sm:text-base shadow-[0_8px_28px_rgba(37,99,235,0.5)]">
                <span>Start a New Brief</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button type="button" onClick={onOpenProjects} className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950/65 backdrop-blur-md border border-white/25 px-5 py-3 text-sm sm:text-base font-medium text-white hover:bg-slate-950/80 transition-all">
                <FolderKanban className="h-4 w-4 text-cyan-300" />
                <span>View My Projects</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-2 text-xs text-slate-100 drop-shadow-[0_1px_6px_rgba(0,0,0,0.7)]">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                Quote-verified requirements
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-cyan-300" />
                Cost, timeline &amp; proposal tools
              </span>
              <button
                type="button"
                onClick={onLoadRestaurantSample}
                className="text-cyan-200 hover:text-white underline underline-offset-4 font-medium transition-colors"
              >
                Load sample request →
              </button>
            </div>
          </div>
        </div>

        {/* Compact Value Showcase */}
        <div className="mt-10 grid gap-4 sm:grid-cols-3 text-left">
          <div className="glass-panel rounded-xl p-4 flex items-start gap-3">
            <div className="rounded-lg bg-emerald-500/15 border border-emerald-400/25 p-2 text-emerald-300">
              <FileText className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#252B37]">Evidence-Backed Scoping</h3>
              <p className="mt-1 text-xs text-[#5e636b] leading-relaxed">
                Separate confirmed facts from vague wishes and missing decisions before you quote.
              </p>
            </div>
          </div>
          <div className="glass-panel rounded-xl p-4 flex items-start gap-3">
            <div className="rounded-lg bg-blue-500/15 border border-blue-400/25 p-2 text-blue-300">
              <Calculator className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#252B37]">Budget &amp; Timeline Planning</h3>
              <p className="mt-1 text-xs text-[#5e636b] leading-relaxed">
                Build editable cost estimates and visual project timelines grounded in confirmed scope.
              </p>
            </div>
          </div>
          <div className="glass-panel rounded-xl p-4 flex items-start gap-3">
            <div className="rounded-lg bg-cyan-500/15 border border-cyan-400/25 p-2 text-cyan-300">
              <CalendarRange className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#252B37]">Proposals &amp; Scope Control</h3>
              <p className="mt-1 text-xs text-[#5e636b] leading-relaxed">
                Generate client-ready proposals and track mid-project scope changes against the original brief.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
