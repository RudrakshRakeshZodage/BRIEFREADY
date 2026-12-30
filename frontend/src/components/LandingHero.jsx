import { BookmarkCheck, History, RefreshCw, ShieldAlert, Sparkles } from 'lucide-react';
import { BriefReadyLogo } from './BrandGraphics';

const CAPABILITY_TAGS = [
  'Confirmed Scope',
  'Verbatim Quotes',
  'Unclear Wording',
  'Missing Gaps',
  'Deliverables',
  'Client Questions',
  'Risk Radar',
  'Export Brief',
];

export default function LandingHero({
  intakeCard,
  onStartAnalysis,
  onOpenProjects,
  onLoadRestaurantSample,
}) {
  return (
    <section id="top" className="no-print relative overflow-hidden">
      <div className="mx-auto max-w-6xl px-4 pt-8 pb-10 sm:px-6 sm:pt-10 lg:px-8">
        {/* Top Centered Emblem + Rule Divider */}
        <div className="text-center">
          <BriefReadyLogo className="mx-auto h-9 w-9" />
          <div className="mt-3 flex items-center justify-center gap-4">
            <span className="hidden h-px w-28 bg-[#DFD9CC] dark:bg-[#2A374E] sm:block" />
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-[#192231] dark:text-[#ECE8DF]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#AC8E4C] dark:bg-[#C5A461]" />
              Evidence-Backed Scoping
              <span className="h-1.5 w-1.5 rounded-full bg-[#AC8E4C] dark:bg-[#C5A461]" />
            </span>
            <span className="hidden h-px w-28 bg-[#DFD9CC] dark:bg-[#2A374E] sm:block" />
          </div>
        </div>

        {/* Editorial 2-Column Hero */}
        <div className="mt-10 grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Editorial Pitch */}
          <div className="lg:col-span-6 space-y-5">
            <h1 className="font-serif text-4xl font-bold tracking-tight text-[#192231] dark:text-[#F2EFE8] sm:text-5xl lg:text-[52px] lg:leading-[1.08]">
              Every great project deserves its{' '}
              <span className="text-[#AC8E4C] dark:text-[#D1B16A]">clear brief.</span>
            </h1>

            <p className="text-[15px] leading-relaxed text-[#575B63] dark:text-[#A4AEBF] sm:text-base">
              Freelancers and small teams routinely receive incomplete requests over WhatsApp,
              Slack, and email. BriefReady separates what is explicitly{' '}
              <strong className="font-semibold text-[#192231] dark:text-[#F2EFE8]">Confirmed</strong> from{' '}
              <strong className="font-semibold text-[#192231] dark:text-[#F2EFE8]">Unclear</strong> wording and{' '}
              <strong className="font-semibold text-[#192231] dark:text-[#F2EFE8]">Missing</strong> decisions—citing
              exact quotes so nothing is silently guessed.
            </p>

            <p className="text-[15px] leading-relaxed text-[#575B63] dark:text-[#A4AEBF]">
              Quote what&apos;s confirmed. Flag what&apos;s missing.{' '}
              <button
                type="button"
                onClick={onLoadRestaurantSample}
                className="font-semibold text-[#192231] dark:text-[#F2EFE8] underline decoration-[#AC8E4C] underline-offset-4 hover:text-[#AC8E4C] dark:hover:text-[#D1B16A] transition-colors"
              >
                Try the restaurant example.
              </button>
            </p>

            {/* Diamond-Separated Tag Strip */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-[13px] font-medium text-[#3A414E] dark:text-[#CBD3E0]">
              {CAPABILITY_TAGS.map((tag) => (
                <span key={tag} className="inline-flex items-center gap-1.5">
                  <span className="text-[10px] text-[#AC8E4C] dark:text-[#D1B16A]" aria-hidden="true">
                    ◆
                  </span>
                  <span>{tag}</span>
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onStartAnalysis}
                className="btn-primary !rounded-lg text-xs sm:text-sm"
              >
                Analyse Your Project Request
              </button>
              <button
                type="button"
                onClick={onOpenProjects}
                className="btn-secondary !rounded-lg text-xs sm:text-sm"
              >
                <History className="h-3.5 w-3.5 text-[#AC8E4C] dark:text-[#D1B16A]" aria-hidden="true" />
                <span>Saved Projects</span>
              </button>
            </div>
          </div>

          {/* Right Elevated Request Card */}
          <div className="lg:col-span-6">{intakeCard}</div>
        </div>

        {/* Section 2: "One workspace for every side of the brief." */}
        <div className="mt-16 border-t border-[#E6E1D6] dark:border-[#263248] pt-12 grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#AC8E4C] dark:text-[#D1B16A]">
              <span className="h-3.5 w-[2px] bg-[#AC8E4C] dark:bg-[#D1B16A]" />
              Who It&apos;s For
            </p>
            <h2 className="mt-2 font-serif text-3xl font-bold tracking-tight text-[#192231] dark:text-[#F2EFE8] sm:text-4xl lg:leading-[1.14]">
              One place for every side of the brief.
            </h2>
          </div>
          <div className="lg:col-span-6">
            <p className="text-[15px] leading-relaxed text-[#575B63] dark:text-[#A4AEBF]">
              Solo freelancers need safe quotes before committing. UI/UX designers need subjective
              adjectives like &ldquo;modern&rdquo; or &ldquo;clean&rdquo; flagged early. Small
              agencies need an audit trail of verbatim client quotes before handoff. BriefReady
              keeps everyone aligned from message one.
            </p>
          </div>
        </div>

        {/* Section 3: "Here's how it works" + 4-Item Card + Curved Arrow */}
        <div id="how-it-works" className="mt-16 pt-4">
          <div className="relative flex items-center gap-3">
            <svg
              viewBox="0 0 64 52"
              fill="none"
              className="hidden sm:block h-11 w-12 -ml-4 text-[#AC8E4C]/70 dark:text-[#D1B16A]/70 shrink-0"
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
            <h3 className="text-xl font-medium tracking-tight text-[#AC8E4C] dark:text-[#D1B16A] sm:text-2xl">
              Here&apos;s how it works
            </h3>
          </div>

          <div className="mt-6 grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6 rounded-2xl border border-[#E6E1D6] dark:border-[#263248] bg-white dark:bg-[#121A2A] p-6 shadow-[0_14px_40px_rgba(25,34,49,0.05)] dark:shadow-[0_16px_44px_rgba(0,0,0,0.45)] space-y-5 transition-colors">
              <div className="flex items-start gap-3.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#AC8E4C]/30 dark:border-[#C5A461]/35 bg-[#FAF6EC] dark:bg-[#1C273D] text-[#AC8E4C] dark:text-[#D1B16A]">
                  <Sparkles className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-[#192231] dark:text-[#F2EFE8]">
                    Verbatim Quote Traceability:
                  </h4>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#575B63] dark:text-[#A4AEBF]">
                    Every confirmed and unclear item links directly to a verified substring in the
                    original client request—click any card to spotlight its source.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#AC8E4C]/30 dark:border-[#C5A461]/35 bg-[#FAF6EC] dark:bg-[#1C273D] text-[#AC8E4C] dark:text-[#D1B16A]">
                  <BookmarkCheck className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-[#192231] dark:text-[#F2EFE8]">
                    No-Assumption Briefs &amp; Checklists:
                  </h4>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#575B63] dark:text-[#A4AEBF]">
                    Unresolved timelines, budgets, and acceptance criteria stay deterministically
                    marked <code className="text-[#9A7D41] dark:text-[#D1B16A]">To be confirmed</code>.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#AC8E4C]/30 dark:border-[#C5A461]/35 bg-[#FAF6EC] dark:bg-[#1C273D] text-[#AC8E4C] dark:text-[#D1B16A]">
                  <ShieldAlert className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-[#192231] dark:text-[#F2EFE8]">
                    Prioritised Questions &amp; Risk Radar:
                  </h4>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#575B63] dark:text-[#A4AEBF]">
                    Surface CRITICAL, HIGH, and MEDIUM follow-up questions plus budget or timeline
                    contradictions before quoting.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#AC8E4C]/30 dark:border-[#C5A461]/35 bg-[#FAF6EC] dark:bg-[#1C273D] text-[#AC8E4C] dark:text-[#D1B16A]">
                  <RefreshCw className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-[#192231] dark:text-[#F2EFE8]">
                    Closed-Loop Reply Updates &amp; SQLite History:
                  </h4>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#575B63] dark:text-[#A4AEBF]">
                    Paste client replies later to upgrade{' '}
                    <code className="text-[#9A7D41] dark:text-[#D1B16A]">To be confirmed</code>{' '}
                    fields into verified scope and save every edit locally.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-4 text-[15px] leading-relaxed text-[#4A505C] dark:text-[#A4AEBF]">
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
            </div>
          </div>

          {/* Centered Closing Display Headline with Gold Loop SVG */}
          <div className="relative mt-14 flex flex-col items-center justify-center text-center">
            <h2 className="font-serif text-3xl font-bold tracking-tight text-[#192231] dark:text-[#F2EFE8] sm:text-4xl">
              See how it{' '}
              <span className="relative inline-block px-2">
                works
                <svg
                  viewBox="0 0 130 48"
                  fill="none"
                  className="pointer-events-none absolute -inset-x-2 -inset-y-1 h-[115%] w-[112%] text-[#AC8E4C] dark:text-[#D1B16A]"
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
          </div>
        </div>
      </div>
    </section>
  );
}
