import { useState } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  FileText,
  HelpCircle,
  Quote,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';

const PREVIEW_ITEMS = [
  {
    id: 'p1',
    status: 'CONFIRMED',
    title: 'Restaurant website, menu page & contact page',
    quote: 'website for our restaurant',
    extraQuotes: ['menu', 'contact page'],
    note: 'Exact quotes verified in client message — promoted safely to Brief & Deliverables.',
  },
  {
    id: 'p2',
    status: 'UNCLEAR',
    title: 'Modern design aesthetic',
    quote: 'modern',
    extraQuotes: [],
    note: 'Subjective adjective flagged as UNCLEAR with clarifying question generated.',
  },
  {
    id: 'p3',
    status: 'UNCLEAR',
    title: 'ASAP launch timing',
    quote: 'Launch ASAP',
    extraQuotes: [],
    note: 'No calendar date stated — brief timeline stays "To be confirmed".',
  },
  {
    id: 'p4',
    status: 'MISSING',
    title: 'Budget & content ownership',
    quote: '',
    extraQuotes: [],
    note: 'Absent from message — added to Prioritised Client Questions.',
  },
];

const STATUS_BADGE = {
  CONFIRMED: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-700',
  UNCLEAR: 'border-amber-400/35 bg-amber-500/15 text-amber-800',
  MISSING: 'border-rose-400/35 bg-rose-500/15 text-rose-700',
};

export default function HowItWorksSection({
  isAuthenticated = false,
  onTryExample,
  onGetStarted,
}) {
  const [selectedId, setSelectedId] = useState('p1');
  const active = PREVIEW_ITEMS.find((i) => i.id === selectedId) || PREVIEW_ITEMS[0];

  const isHighlighted = (token) => {
    if (!active.quote) return false;
    return active.quote === token || active.extraQuotes.includes(token);
  };

  return (
    <section
      id="how-it-works"
      className="no-print mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="border-t border-[#E6E1D6] pt-12">
        <div className="relative flex items-center gap-3">
          <svg
            viewBox="0 0 64 52"
            fill="none"
            className="hidden sm:block h-11 w-12 -ml-4 text-[#AC8E4C]/70 shrink-0"
            aria-hidden="true"
          >
            <path
              d="M4 44C14 44 26 30 34 18C38 12 46 10 56 11M56 11L48 5M56 11L50 19"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <h3 className="text-xl font-medium tracking-tight text-[#AC8E4C] sm:text-2xl">
            Here&apos;s how it works
          </h3>
        </div>

        <div className="mt-6 grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6 rounded-2xl border border-[#E6E1D6] bg-white p-6 shadow-[0_14px_40px_rgba(25,34,49,0.05)] space-y-5">
            <div className="flex items-start gap-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#AC8E4C]/30 bg-[#FAF6EC] text-[#AC8E4C]">
                <Sparkles className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-[#192231]">
                  Verbatim Quote Traceability:
                </h4>
                <p className="mt-0.5 text-xs leading-relaxed text-[#575B63]">
                  Every confirmed and unclear item links directly to a verified substring in the
                  original client request—click any card to spotlight its source.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#AC8E4C]/30 bg-[#FAF6EC] text-[#AC8E4C]">
                <BookmarkCheck className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-[#192231]">
                  No-Assumption Briefs &amp; Checklists:
                </h4>
                <p className="mt-0.5 text-xs leading-relaxed text-[#575B63]">
                  Unresolved timelines, budgets, and acceptance criteria stay deterministically
                  marked <code className="text-[#9A7D41]">To be confirmed</code>.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#AC8E4C]/30 bg-[#FAF6EC] text-[#AC8E4C]">
                <ShieldAlert className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-[#192231]">
                  Prioritised Questions &amp; Risk Radar:
                </h4>
                <p className="mt-0.5 text-xs leading-relaxed text-[#575B63]">
                  Surface CRITICAL, HIGH, and MEDIUM follow-up questions plus budget or timeline
                  contradictions before quoting.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#AC8E4C]/30 bg-[#FAF6EC] text-[#AC8E4C]">
                <RefreshCw className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-[#192231]">
                  Closed-Loop Reply Updates &amp; Private History:
                </h4>
                <p className="mt-0.5 text-xs leading-relaxed text-[#575B63]">
                  Paste client replies later to upgrade{' '}
                  <code className="text-[#9A7D41]">To be confirmed</code>{' '}
                  fields into verified scope—all stored privately in your SQLite workspace.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4 text-[15px] leading-relaxed text-[#4A505C]">
            <p>
              BriefReady pairs structured AI extraction with deterministic Python verification so
              speed never comes at the cost of invented requirements. Unverified claims are
              automatically downgraded for human review.
            </p>
            <p>
              Once verified, edit your project brief directly, track confirmed deliverables,
              estimate cost and timeline, and copy a client-ready proposal or clarification email
              in seconds.
            </p>

            <div className="pt-2">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={onTryExample}
                  className="btn-secondary !rounded-lg text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#AC8E4C]" aria-hidden="true" />
                  <span>Load Restaurant Example in Workspace</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="btn-secondary !rounded-lg text-xs"
                >
                  <span>Create Free Account to Analyse</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#AC8E4C]" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Centered Display Headline + Interactive 3-Step Example Preview */}
        <div className="relative mt-14 flex flex-col items-center justify-center text-center">
          <h2 className="font-serif text-3xl font-bold tracking-tight text-[#192231] sm:text-4xl">
            See how it{' '}
            <span className="relative inline-block px-2">
              works
              <svg
                viewBox="0 0 130 48"
                fill="none"
                className="pointer-events-none absolute -inset-x-2 -inset-y-1 h-[115%] w-[112%] text-[#AC8E4C]"
                aria-hidden="true"
              >
                <ellipse
                  cx="65"
                  cy="24"
                  rx="58"
                  ry="18"
                  transform="rotate(-4 65 24)"
                  stroke="currentColor"
                  strokeWidth="1.8"
                />
              </svg>
            </span>{' '}
            for you
          </h2>
          <p className="mt-2 text-xs text-[#575B63] sm:text-sm">
            Click any extracted item below to see how BriefReady traces exact quotes and prevents guesswork.
          </p>
        </div>

        <div className="mt-7 grid gap-4 lg:grid-cols-12">
          {/* Step 1: Original Message with Interactive Highlights */}
          <div className="lg:col-span-4 glass-panel rounded-2xl p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#AC8E4C]">
                  1. Original Request
                </span>
                <Quote className="h-3.5 w-3.5 text-[#AC8E4C]" aria-hidden="true" />
              </div>

              <div className="rounded-xl border border-[#E6E1D6] bg-[#FAF9F6] p-4 text-sm leading-relaxed text-[#192231]">
                &ldquo;Build a{' '}
                <mark
                  onClick={() => setSelectedId('p2')}
                  className={`cursor-pointer rounded-sm px-0.5 transition-all ${
                    isHighlighted('modern')
                      ? 'bg-amber-500/30 ring-2 ring-[#AC8E4C] text-[#192231]'
                      : 'bg-amber-500/15 text-amber-950'
                  }`}
                >
                  modern
                </mark>{' '}
                <mark
                  onClick={() => setSelectedId('p1')}
                  className={`cursor-pointer rounded-sm px-0.5 transition-all ${
                    isHighlighted('website for our restaurant')
                      ? 'bg-emerald-500/30 ring-2 ring-[#AC8E4C] text-[#192231]'
                      : 'bg-emerald-500/15 text-emerald-950'
                  }`}
                >
                  website for our restaurant
                </mark>
                . We need a{' '}
                <mark
                  onClick={() => setSelectedId('p1')}
                  className={`cursor-pointer rounded-sm px-0.5 transition-all ${
                    isHighlighted('menu')
                      ? 'bg-emerald-500/30 ring-2 ring-[#AC8E4C] text-[#192231]'
                      : 'bg-emerald-500/15 text-emerald-950'
                  }`}
                >
                  menu
                </mark>{' '}
                and{' '}
                <mark
                  onClick={() => setSelectedId('p1')}
                  className={`cursor-pointer rounded-sm px-0.5 transition-all ${
                    isHighlighted('contact page')
                      ? 'bg-emerald-500/30 ring-2 ring-[#AC8E4C] text-[#192231]'
                      : 'bg-emerald-500/15 text-emerald-950'
                  }`}
                >
                  contact page
                </mark>
                .{' '}
                <mark
                  onClick={() => setSelectedId('p3')}
                  className={`cursor-pointer rounded-sm px-0.5 transition-all ${
                    isHighlighted('Launch ASAP')
                      ? 'bg-amber-500/30 ring-2 ring-[#AC8E4C] text-[#192231]'
                      : 'bg-amber-500/15 text-amber-950'
                  }`}
                >
                  Launch ASAP
                </mark>
                .&rdquo;
              </div>
            </div>

            <p className="text-xs leading-relaxed text-[#575B63] border-t border-[#EAE5DA] pt-3">
              {active.note}
            </p>
          </div>

          {/* Step 2: Interactive Classification Cards */}
          <div className="lg:col-span-4 glass-panel rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#AC8E4C]">
                2. Classified &amp; Verified
              </span>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            </div>

            <div className="space-y-2">
              {PREVIEW_ITEMS.map((item) => {
                const isSelected = item.id === active.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full text-left rounded-xl border p-2.5 transition-all ${
                      isSelected
                        ? 'border-[#AC8E4C] bg-[#FAF6EC] shadow-sm'
                        : 'border-[#E6E1D6] bg-[#FAF9F6] hover:border-[#AC8E4C]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          STATUS_BADGE[item.status]
                        }`}
                      >
                        {item.status}
                      </span>
                      {item.quote ? (
                        <span className="text-[10px] font-mono text-emerald-700">
                          Quote verified
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono text-rose-700">
                          Missing detail
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs font-semibold text-[#192231]">{item.title}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3: Safe Brief & Client Questions Output */}
          <div className="lg:col-span-4 glass-panel rounded-2xl p-5 flex flex-col justify-between space-y-3">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#AC8E4C]">
                  3. Brief &amp; Client Questions
                </span>
                <FileText className="h-3.5 w-3.5 text-[#AC8E4C]" aria-hidden="true" />
              </div>

              <div className="rounded-xl border border-[#E6E1D6] bg-[#FAF9F6] p-3 space-y-2 text-xs">
                <div>
                  <span className="font-semibold text-[#575B63] uppercase tracking-wider text-[10px]">
                    Confirmed Deliverables
                  </span>
                  <p className="mt-0.5 font-medium text-[#192231]">Menu page, Contact page</p>
                </div>
                <div className="grid grid-cols-2 gap-2 border-t border-[#E6E1D6] pt-2">
                  <div>
                    <span className="font-semibold text-[#575B63] uppercase tracking-wider text-[10px]">
                      Timeline
                    </span>
                    <p className="mt-0.5 italic text-amber-800">To be confirmed</p>
                  </div>
                  <div>
                    <span className="font-semibold text-[#575B63] uppercase tracking-wider text-[10px]">
                      Budget
                    </span>
                    <p className="mt-0.5 italic text-amber-800">To be confirmed</p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-xs space-y-1">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-rose-700">
                  <HelpCircle className="h-3 w-3" aria-hidden="true" />
                  <span>CRITICAL Question to Send Client</span>
                </div>
                <p className="text-[#192231] font-medium">
                  &ldquo;What exact launch date are you targeting, and what is your budget range?&rdquo;
                </p>
              </div>
            </div>

            <p className="text-[11px] text-[#575B63]">
              Edit, export, track deliverables, and update with client replies inside your dashboard.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
