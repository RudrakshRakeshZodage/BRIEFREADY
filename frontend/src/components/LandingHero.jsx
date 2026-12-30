import { Lock } from 'lucide-react';
import { BriefReadyLogo } from './BrandGraphics';
import HowItWorksSection from './HowItWorksSection';

const CAPABILITY_TAGS = [
  'Confirmed Scope',
  'Verbatim Quotes',
  'Unclear Wording',
  'Missing Gaps',
  'Deliverables',
  'Client Questions',
  'Risk Radar',
  'Private Sessions',
];

export default function LandingHero({
  authCard,
  onSelectAuthMode,
}) {
  return (
    <section id="top" className="no-print relative overflow-hidden">
      <div className="mx-auto max-w-6xl px-4 pt-8 pb-10 sm:px-6 sm:pt-10 lg:px-8">
        {/* Top Centered Emblem + Rule Divider */}
        <div className="text-center">
          <BriefReadyLogo className="mx-auto h-9 w-9" />
          <div className="mt-3 flex items-center justify-center gap-4">
            <span className="hidden h-px w-28 bg-[#DFD9CC] sm:block" />
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-[#192231]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#AC8E4C]" />
              Evidence-Backed Scoping
              <span className="h-1.5 w-1.5 rounded-full bg-[#AC8E4C]" />
            </span>
            <span className="hidden h-px w-28 bg-[#DFD9CC] sm:block" />
          </div>
        </div>

        {/* Editorial 2-Column Hero */}
        <div className="mt-10 grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Editorial Pitch */}
          <div className="lg:col-span-6 space-y-5">
            <h1 className="font-serif text-4xl font-bold tracking-tight text-[#192231] sm:text-5xl lg:text-[52px] lg:leading-[1.08]">
              Every great project deserves its{' '}
              <span className="text-[#AC8E4C]">clear brief.</span>
            </h1>

            <p className="text-[15px] leading-relaxed text-[#575B63] sm:text-base">
              Freelancers and small teams routinely receive incomplete requests over WhatsApp,
              Slack, and email. BriefReady separates what is explicitly{' '}
              <strong className="font-semibold text-[#192231]">Confirmed</strong> from{' '}
              <strong className="font-semibold text-[#192231]">Unclear</strong> wording and{' '}
              <strong className="font-semibold text-[#192231]">Missing</strong> decisions—citing
              exact quotes so nothing is silently guessed.
            </p>

            <p className="text-[15px] leading-relaxed text-[#575B63]">
              Quote what&apos;s confirmed. Flag what&apos;s missing. Sign in or create a free account
              to analyse project requests in your private scoping dashboard.
            </p>

            {/* Diamond-Separated Tag Strip */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-[13px] font-medium text-[#3A414E]">
              {CAPABILITY_TAGS.map((tag) => (
                <span key={tag} className="inline-flex items-center gap-1.5">
                  <span className="text-[10px] text-[#AC8E4C]" aria-hidden="true">
                    ◆
                  </span>
                  <span>{tag}</span>
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onSelectAuthMode?.('register')}
                className="btn-primary !rounded-lg text-xs sm:text-sm"
              >
                Analyse Your Project Request
              </button>
              <button
                type="button"
                onClick={() => onSelectAuthMode?.('login')}
                className="btn-secondary !rounded-lg text-xs sm:text-sm"
              >
                <Lock className="h-3.5 w-3.5 text-[#AC8E4C]" aria-hidden="true" />
                <span>Sign In to Dashboard</span>
              </button>
            </div>
          </div>

          {/* Right Elevated Auth Card */}
          <div className="lg:col-span-6">{authCard}</div>
        </div>

        {/* Section 2: "One workspace for every side of the brief." */}
        <div id="who-its-for" className="mt-16 border-t border-[#E6E1D6] pt-12 grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#AC8E4C]">
              <span className="h-3.5 w-[2px] bg-[#AC8E4C]" />
              Who It&apos;s For
            </p>
            <h2 className="mt-2 font-serif text-3xl font-bold tracking-tight text-[#192231] sm:text-4xl lg:leading-[1.14]">
              One place for every side of the brief.
            </h2>
          </div>
          <div className="lg:col-span-6">
            <p className="text-[15px] leading-relaxed text-[#575B63]">
              Solo freelancers need safe quotes before committing. UI/UX designers need subjective
              adjectives like &ldquo;modern&rdquo; or &ldquo;clean&rdquo; flagged early. Small
              agencies need an audit trail of verbatim client quotes before handoff. BriefReady
              keeps everyone aligned from message one.
            </p>
          </div>
        </div>
      </div>

      {/* Section 3: Reusable How It Works + Interactive Visual Preview */}
      <HowItWorksSection onGetStarted={() => onSelectAuthMode?.('register')} />
    </section>
  );
}
