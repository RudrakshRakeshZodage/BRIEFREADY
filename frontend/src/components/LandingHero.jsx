import { ArrowDown, CheckCircle2, HelpCircle, ShieldCheck } from 'lucide-react';

export default function LandingHero({ onStartAnalysis, onLoadRestaurantSample }) {
  return (
    <section
      aria-labelledby="hero-heading"
      className="no-print border-b border-slate-200 bg-white"
    >
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
            <ShieldCheck className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
            <span>Pre-Quote Scoping Assistant for Freelancers &amp; Small Dev Teams</span>
          </div>

          <h1
            id="hero-heading"
            className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl"
          >
            Quote what&apos;s confirmed. Flag what&apos;s missing.
          </h1>

          <p className="mt-3 text-base leading-relaxed text-slate-600 sm:text-lg">
            Turn informal WhatsApp, Slack, and email client messages into structured,
            editable project briefs. Every confirmed requirement links to a verified
            verbatim quote, and unresolved scope gaps default strictly to{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-sm text-slate-800">
              To be confirmed
            </code>
            .
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStartAnalysis}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2"
            >
              <span>Analyse Your Project Request</span>
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onLoadRestaurantSample}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <span>Try Restaurant Example</span>
            </button>
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <span>1. Evidence Traceability</span>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              Every{' '}
              <span className="inline-block rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-semibold text-emerald-800">
                CONFIRMED
              </span>{' '}
              and{' '}
              <span className="inline-block rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-800">
                UNCLEAR
              </span>{' '}
              item is verified deterministically against the exact quote in the client message.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-800">
              <ShieldCheck className="h-4 w-4 text-blue-600" aria-hidden="true" />
              <span>2. No-Assumption Briefs</span>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              Zero invented deadlines, budgets, or deliverables. Unresolved fields stay marked{' '}
              <span className="font-mono text-xs font-semibold text-slate-800">
                To be confirmed
              </span>{' '}
              until you confirm them.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-800">
              <HelpCircle className="h-4 w-4 text-rose-600" aria-hidden="true" />
              <span>3. Prioritised Clarification</span>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              Flags{' '}
              <span className="inline-block rounded bg-rose-100 px-1.5 py-0.5 text-xs font-semibold text-rose-800">
                MISSING
              </span>{' '}
              decisions and ranks client follow-up questions as CRITICAL, HIGH, or MEDIUM.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
