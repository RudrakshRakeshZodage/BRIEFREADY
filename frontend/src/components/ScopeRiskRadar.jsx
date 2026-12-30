import { AlertOctagon, CheckCircle2, ChevronDown, ChevronUp, Quote } from 'lucide-react';
import { useState } from 'react';

const SEVERITY_BADGES = {
  CRITICAL: 'border-rose-400/40 bg-rose-500/15 text-rose-800 dark:text-rose-300',
  HIGH: 'border-amber-400/40 bg-amber-500/15 text-amber-800 dark:text-amber-300',
  MEDIUM: 'border-slate-400/30 bg-[#EDE7DC]/80 dark:bg-[#1E2940] text-[#192231] dark:text-[#CBD3E0]',
};

const CATEGORY_LABELS = {
  budget_mismatch: 'Budget Mismatch',
  timeline_mismatch: 'Timeline Mismatch',
  contradiction: 'Internal Contradiction',
  feasibility: 'Feasibility Risk',
  compliance: 'Compliance Risk',
};

export default function ScopeRiskRadar({ riskAlerts }) {
  const [expanded, setExpanded] = useState(true);

  if (!riskAlerts || riskAlerts.length === 0) {
    return (
      <div className="glass-card flex items-center justify-between rounded-xl border-l-2 border-l-emerald-500 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300 animate-fade-in-up">
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500 dark:text-emerald-400" aria-hidden="true" />
          <span>
            <strong className="text-[#192231] dark:text-[#F2EFE8]">No Scope Conflicts Detected:</strong> Budget, timeline, and technical expectations appear consistent.
          </span>
        </div>
      </div>
    );
  }

  return (
    <section
      aria-labelledby="risk-radar-heading"
      className="glass-panel rounded-2xl border-rose-500/30 dark:border-rose-500/40 p-4 sm:p-5 animate-fade-in-up"
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-rose-500/15 border border-rose-400/30 p-1.5 text-rose-700 dark:text-rose-300">
            <AlertOctagon className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
          </div>
          <div>
            <h3 id="risk-radar-heading" className="font-serif text-base font-bold text-[#192231] dark:text-[#F2EFE8]">
              Scope Risk Alerts ({riskAlerts.length})
            </h3>
            <p className="text-xs text-[#5e636b] dark:text-[#9CA6B8]">
              Potential contradictions or feasibility risks to address before quoting
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="h-4 w-4 text-[#5e636b] dark:text-[#9CA6B8]" />
        ) : (
          <ChevronDown className="h-4 w-4 text-[#5e636b] dark:text-[#9CA6B8]" />
        )}
      </button>

      {expanded && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {riskAlerts.map((alert, idx) => (
            <div
              key={alert.id || idx}
              className="glass-card rounded-xl p-3.5 border-l-2 border-l-rose-400 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#192231] dark:text-[#F2EFE8]">
                  {CATEGORY_LABELS[alert.category] || alert.category || 'Scope Risk'}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    SEVERITY_BADGES[alert.severity] || SEVERITY_BADGES.MEDIUM
                  }`}
                >
                  {alert.severity || 'MEDIUM'}
                </span>
              </div>
              <p className="text-xs text-[#3f4652] dark:text-[#CBD3E0] leading-relaxed">{alert.description}</p>
              {(alert.evidence_quotes?.length > 0 || alert.evidence_quote) && (
                <div className="flex flex-wrap gap-1.5">
                  {(alert.evidence_quotes || [alert.evidence_quote]).map((q, qIdx) => (
                    <div
                      key={qIdx}
                      className="flex items-start gap-1.5 rounded-lg bg-[#F3EFE8]/90 dark:bg-[#111927] border border-[#E6E1D6] dark:border-[#29364E] px-2.5 py-1.5 text-[11px] text-[#5e636b] dark:text-[#A4AEBF] italic"
                    >
                      <Quote className="h-3 w-3 shrink-0 text-rose-500 dark:text-rose-400 mt-0.5" />
                      <span>&ldquo;{q}&rdquo;</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
