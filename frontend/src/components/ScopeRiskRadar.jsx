import { AlertOctagon, CheckCircle2, Quote, ShieldAlert } from 'lucide-react';

const SEVERITY_BADGES = {
  CRITICAL: 'border-rose-300 bg-rose-100 text-rose-900',
  HIGH: 'border-amber-300 bg-amber-100 text-amber-900',
  MEDIUM: 'border-slate-300 bg-slate-100 text-slate-800',
};

const CATEGORY_LABELS = {
  budget_mismatch: 'Budget Mismatch',
  timeline_mismatch: 'Timeline Mismatch',
  contradiction: 'Internal Contradiction',
  feasibility: 'Feasibility Risk',
  compliance: 'Compliance Risk',
};

export default function ScopeRiskRadar({ riskAlerts }) {
  if (!riskAlerts || riskAlerts.length === 0) {
    return (
      <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-900">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          <span>
            <strong>Scope Conflict Radar:</strong> No budget, timeline, or technical
            contradictions detected in this request.
          </span>
        </div>
      </div>
    );
  }

  return (
    <section
      aria-labelledby="risk-radar-heading"
      className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertOctagon className="h-5 w-5 text-rose-600" aria-hidden="true" />
          <h3 id="risk-radar-heading" className="text-sm font-bold text-slate-900">
            Scope Risk &amp; Contradiction Radar ({riskAlerts.length} Alert
            {riskAlerts.length === 1 ? '' : 's'})
          </h3>
        </div>
        <span className="text-xs font-medium text-rose-800">
          Resolve before sending a fixed-price quote
        </span>
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {riskAlerts.map((alert) => (
          <div
            key={alert.id}
            className="rounded-lg border border-rose-200 bg-white p-3.5 shadow-2xs"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-bold ${
                  SEVERITY_BADGES[alert.severity] || SEVERITY_BADGES.MEDIUM
                }`}
              >
                <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                {alert.severity}
              </span>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                {CATEGORY_LABELS[alert.category] || alert.category}
              </span>
              <span className="text-[11px] text-slate-400">
                {alert.source === 'deterministic' ? 'Rule-Verified' : 'AI + Quote Verified'}
              </span>
            </div>

            <h4 className="mt-2 text-sm font-semibold text-slate-900">{alert.title}</h4>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">{alert.description}</p>

            {alert.evidence_quotes && alert.evidence_quotes.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {alert.evidence_quotes.map((q, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-700"
                  >
                    <Quote className="h-2.5 w-2.5 text-slate-400" aria-hidden="true" />
                    &ldquo;{q}&rdquo;
                  </span>
                ))}
              </div>
            )}

            <p className="mt-2 rounded bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700">
              <strong>Recommended action:</strong> {alert.recommendation}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
