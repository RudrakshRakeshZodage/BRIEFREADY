import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Eye,
  Flag,
  MessageSquarePlus,
  Quote,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';

const CLASSIFICATION_STYLES = {
  CONFIRMED: {
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    mark: 'bg-emerald-100/90 text-emerald-950 border-b-2 border-emerald-500',
    activeMark: 'bg-emerald-200 text-emerald-950 ring-2 ring-blue-600 rounded-sm',
    icon: CheckCircle2,
    label: 'CONFIRMED',
  },
  UNCLEAR: {
    badge: 'border-amber-200 bg-amber-50 text-amber-800',
    mark: 'bg-amber-100/90 text-amber-950 border-b-2 border-amber-500',
    activeMark: 'bg-amber-200 text-amber-950 ring-2 ring-blue-600 rounded-sm',
    icon: AlertTriangle,
    label: 'UNCLEAR',
  },
  MISSING: {
    badge: 'border-rose-200 bg-rose-50 text-rose-800',
    mark: '',
    activeMark: '',
    icon: AlertCircle,
    label: 'MISSING',
  },
};

const CATEGORY_LABELS = {
  project_description: 'Project Overview',
  feature: 'Feature',
  deliverable: 'Deliverable',
  page_or_module: 'Page / Module',
  timeline: 'Timeline',
  budget: 'Budget',
  responsibility: 'Responsibility',
  technical_constraint: 'Tech Constraint',
  acceptance_criteria: 'Acceptance Criteria',
  other: 'Scope Detail',
};

function buildTextSegments(rawText, requirements, activeReqId) {
  if (!rawText) return [];

  const coveredSpans = [];
  for (const req of requirements) {
    if (req.classification === 'MISSING' || !req.spans || req.spans.length === 0) continue;
    for (const span of req.spans) {
      const start = Math.max(0, Math.min(rawText.length, span.start));
      const end = Math.max(start, Math.min(rawText.length, span.end));
      if (end > start) {
        coveredSpans.push({
          reqId: req.id,
          classification: req.classification,
          start,
          end,
        });
      }
    }
  }

  if (coveredSpans.length === 0) {
    return [{ start: 0, end: rawText.length, text: rawText, reqIds: [], classification: null, isActive: false }];
  }

  const points = new Set([0, rawText.length]);
  for (const s of coveredSpans) {
    points.add(s.start);
    points.add(s.end);
  }
  const sortedPoints = Array.from(points).sort((a, b) => a - b);

  const segments = [];
  for (let i = 0; i < sortedPoints.length - 1; i += 1) {
    const segStart = sortedPoints[i];
    const segEnd = sortedPoints[i + 1];
    if (segEnd <= segStart) continue;

    const matching = coveredSpans.filter((s) => s.start <= segStart && s.end >= segEnd);
    const activeMatch = matching.find((m) => m.reqId === activeReqId);
    const confirmedMatch = matching.find((m) => m.classification === 'CONFIRMED');
    const primary = activeMatch || confirmedMatch || matching[0] || null;

    segments.push({
      start: segStart,
      end: segEnd,
      text: rawText.slice(segStart, segEnd),
      reqIds: matching.map((m) => m.reqId),
      primaryReqId: primary ? primary.reqId : null,
      classification: primary ? primary.classification : null,
      isActive: Boolean(activeMatch),
    });
  }
  return segments;
}

export default function SplitEvidenceWorkspace({
  analysis,
  activeReqId,
  onSelectRequirement,
  onUpdateRequirement,
  onConfirmToBrief,
  onRerunFresh,
  isRerunning,
}) {
  const [filter, setFilter] = useState('ALL');
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [updatingReqId, setUpdatingReqId] = useState(null);
  const sourceContainerRef = useRef(null);

  const summary = analysis.verification_summary;
  const redaction = analysis.meta.pii_redaction;

  const segments = useMemo(
    () => buildTextSegments(analysis.raw_text, analysis.requirements, activeReqId),
    [analysis.raw_text, analysis.requirements, activeReqId]
  );

  const filteredRequirements = useMemo(() => {
    if (filter === 'ALL') return analysis.requirements;
    if (filter === 'REVIEW') return analysis.requirements.filter((r) => r.needs_review);
    return analysis.requirements.filter((r) => r.classification === filter);
  }, [analysis.requirements, filter]);

  useEffect(() => {
    if (!activeReqId || !sourceContainerRef.current) return;
    const target = sourceContainerRef.current.querySelector('[data-active-highlight="true"]');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeReqId]);

  const handleQuickReclassify = async (req, nextClassification) => {
    setUpdatingReqId(req.id);
    try {
      await onUpdateRequirement(req.id, {
        classification: nextClassification,
        human_reviewed: true,
      });
    } finally {
      setUpdatingReqId(null);
    }
  };

  const handlePushToBrief = async (req) => {
    setUpdatingReqId(req.id);
    try {
      await onConfirmToBrief(req);
    } finally {
      setUpdatingReqId(null);
    }
  };

  const handleSaveNote = async (req) => {
    setUpdatingReqId(req.id);
    try {
      await onUpdateRequirement(req.id, {
        human_reviewed: true,
        review_note: noteDraft,
      });
      setEditingNoteId(null);
    } finally {
      setUpdatingReqId(null);
    }
  };

  return (
    <section aria-labelledby="results-heading" className="no-print space-y-4">
      {/* Audit Telemetry Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="results-heading" className="text-lg font-bold text-slate-900">
                {analysis.title}
              </h2>
              <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
                v{analysis.version}
              </span>
              {analysis.meta.saved_to_db ? (
                <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                  Saved in SQLite
                </span>
              ) : (
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                  Transient Session
                </span>
              )}
              {analysis.meta.cached && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                  <Zap className="h-3 w-3" aria-hidden="true" />
                  SQLite Cache Hit
                </span>
              )}
              {redaction?.redacted_before_ai && redaction.items_masked > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-800">
                  <Shield className="h-3 w-3" aria-hidden="true" />
                  Privacy Shield: {redaction.items_masked} PII masked before Groq
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Model: <code className="font-mono text-slate-700">{analysis.meta.model_used}</code>
              {analysis.meta.fallback_used ? ' (fallback used)' : ''} • Latency:{' '}
              <span className="font-mono text-slate-700">
                {analysis.meta.latency_ms}ms
              </span>{' '}
              • {analysis.meta.char_count.toLocaleString()} chars
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {analysis.meta.cached && onRerunFresh && (
              <button
                type="button"
                disabled={isRerunning}
                onClick={onRerunFresh}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isRerunning ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>Re-run Fresh</span>
              </button>
            )}

            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
              <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <span className="text-slate-600">Quote Verification:</span>
              <span className="font-bold text-slate-900">
                {summary.verified_quotes_count}/{summary.quoted_requirements_count} (
                {summary.quote_verification_rate}%)
              </span>
            </div>

            {summary.flagged_for_review_count > 0 && (
              <div className="flex items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-medium text-orange-800">
                <ShieldAlert className="h-4 w-4 text-orange-600" aria-hidden="true" />
                <span>{summary.flagged_for_review_count} Flagged for Review</span>
              </div>
            )}
          </div>
        </div>

        {/* Metric Tiles + Scoping Coverage */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
              CONFIRMED
            </span>
            <p className="mt-0.5 text-2xl font-bold text-emerald-950">{summary.confirmed_count}</p>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
              UNCLEAR
            </span>
            <p className="mt-0.5 text-2xl font-bold text-amber-950">{summary.unclear_count}</p>
          </div>
          <div className="rounded-lg border border-rose-200 bg-rose-50/60 px-3 py-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-rose-800">
              MISSING
            </span>
            <p className="mt-0.5 text-2xl font-bold text-rose-950">{summary.missing_count}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              AUTO-DOWNGRADED
            </span>
            <p className="mt-0.5 text-2xl font-bold text-slate-900">
              {summary.unverified_downgraded_count}
            </p>
          </div>
          <div className="col-span-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 sm:col-span-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                SCOPE READINESS
              </span>
              <span className="text-xs font-bold text-slate-900">
                {summary.scoping_coverage_pct}%
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-blue-600 transition-all duration-300"
                style={{ width: `${summary.scoping_coverage_pct}%` }}
              />
            </div>
            <p
              className="mt-1.5 truncate text-[11px] text-slate-500"
              title={`Missing: ${summary.missing_dimensions.join(', ')}`}
            >
              {summary.covered_dimensions.length}/8 dimensions confirmed
            </p>
          </div>
        </div>
      </div>

      {/* Split-Pane Evidence Workspace */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* LEFT PANE: Original Client Request with Highlighted Evidence */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-5">
          <div className="border-b border-slate-200 px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Original Client Request
                </h3>
                <p className="text-xs text-slate-500">
                  Click any requirement or highlight to inspect source evidence.
                </p>
              </div>
              <Eye className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] font-medium">
              <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-100 px-1.5 py-0.5 text-emerald-900">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                CONFIRMED
              </span>
              <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-100 px-1.5 py-0.5 text-amber-900">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                UNCLEAR
              </span>
              <span className="inline-flex items-center gap-1 rounded border border-blue-300 bg-blue-50 px-1.5 py-0.5 text-blue-800">
                Active Focus
              </span>
            </div>
          </div>

          <div
            ref={sourceContainerRef}
            className="evidence-scroll max-h-[540px] flex-1 overflow-y-auto p-4 font-mono text-[13px] leading-relaxed text-slate-800 whitespace-pre-wrap"
          >
            {segments.map((seg, idx) => {
              if (!seg.classification) {
                return <span key={idx}>{seg.text}</span>;
              }
              const style = CLASSIFICATION_STYLES[seg.classification];
              return (
                <mark
                  key={`${seg.start}-${seg.end}-${idx}`}
                  data-active-highlight={seg.isActive ? 'true' : 'false'}
                  onClick={() => seg.primaryReqId && onSelectRequirement(seg.primaryReqId)}
                  title="Click to jump to linked requirement"
                  className={`cursor-pointer px-0.5 transition ${
                    seg.isActive ? style.activeMark : style.mark
                  }`}
                >
                  {seg.text}
                </mark>
              );
            })}
          </div>
        </div>

        {/* RIGHT PANE: Structured Requirements + Classification + Human Oversight */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-7">
          <div className="border-b border-slate-200 px-4 py-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Extracted Requirements &amp; Verification
              </h3>
              <p className="text-xs text-slate-500">
                Every CONFIRMED and UNCLEAR item requires a verified verbatim quote.
              </p>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {[
                { key: 'ALL', label: `All (${analysis.requirements.length})` },
                { key: 'CONFIRMED', label: `CONFIRMED (${summary.confirmed_count})` },
                { key: 'UNCLEAR', label: `UNCLEAR (${summary.unclear_count})` },
                { key: 'MISSING', label: `MISSING (${summary.missing_count})` },
                { key: 'REVIEW', label: `Needs Review (${summary.flagged_for_review_count})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                    filter === tab.key
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="evidence-scroll max-h-[540px] flex-1 space-y-2.5 overflow-y-auto p-4">
            {filteredRequirements.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                No requirements match the selected filter.
              </div>
            ) : (
              filteredRequirements.map((req) => {
                const style = CLASSIFICATION_STYLES[req.classification];
                const StatusIcon = style.icon;
                const isSelected = activeReqId === req.id;

                return (
                  <article
                    key={req.id}
                    onClick={() => onSelectRequirement(req.id)}
                    className={`cursor-pointer rounded-lg border p-3.5 transition ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50/30 ring-1 ring-blue-500'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold tracking-wide ${style.badge}`}
                        >
                          <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{style.label}</span>
                        </span>

                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {CATEGORY_LABELS[req.category] || req.category}
                        </span>

                        {req.source_version > 1 && (
                          <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-800">
                            Reply v{req.source_version}
                          </span>
                        )}

                        {req.classification !== 'MISSING' && (
                          <span
                            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium ${
                              req.quote_verified
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                            <span>
                              {req.quote_verified
                                ? req.match_type === 'exact'
                                  ? 'Exact Quote Verified'
                                  : 'Normalized Quote Verified'
                                : 'Unverified Quote'}
                            </span>
                          </span>
                        )}

                        {req.needs_review && (
                          <span className="inline-flex items-center gap-1 rounded border border-orange-200 bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-orange-800">
                            <Flag className="h-3 w-3" aria-hidden="true" />
                            <span>Review Flagged</span>
                          </span>
                        )}

                        {req.human_reviewed && (
                          <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-800">
                            Human Reviewed
                          </span>
                        )}
                      </div>
                    </div>

                    <h4 className="mt-2 text-sm font-semibold text-slate-900">{req.title}</h4>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {req.rationale}
                    </p>

                    {req.evidence_quote && (
                      <div className="mt-2.5 flex items-start gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-700">
                        <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                        <span className="font-mono italic">&ldquo;{req.evidence_quote}&rdquo;</span>
                      </div>
                    )}

                    {req.uncertainty_reason && req.classification !== 'CONFIRMED' && (
                      <p className="mt-2 text-xs text-slate-600">
                        <span className="font-semibold text-slate-700">Gap / Ambiguity: </span>
                        {req.uncertainty_reason}
                      </p>
                    )}

                    {req.verification_flag && (
                      <div className="mt-2 flex items-start gap-1.5 rounded-md border border-orange-200 bg-orange-50 px-2.5 py-1.5 text-xs text-orange-900">
                        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange-600" aria-hidden="true" />
                        <span>{req.verification_flag}</span>
                      </div>
                    )}

                    {req.review_note && (
                      <p className="mt-2 rounded bg-blue-50 px-2.5 py-1.5 text-xs text-blue-900">
                        <strong>Reviewer note:</strong> {req.review_note}
                      </p>
                    )}

                    {/* Human Review + Sync to Brief Controls */}
                    <div
                      className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-slate-500">Reclassify:</span>
                        {['CONFIRMED', 'UNCLEAR', 'MISSING'].map((cls) => (
                          <button
                            key={cls}
                            type="button"
                            disabled={updatingReqId === req.id || req.classification === cls}
                            onClick={() => handleQuickReclassify(req, cls)}
                            className={`rounded border px-2 py-0.5 text-[11px] font-medium transition ${
                              req.classification === cls
                                ? 'border-slate-800 bg-slate-800 text-white'
                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            } disabled:opacity-60`}
                          >
                            {cls}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-3">
                        {onConfirmToBrief && (
                          <button
                            type="button"
                            disabled={updatingReqId === req.id}
                            onClick={() => handlePushToBrief(req)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-900"
                          >
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Confirm &amp; Push to Brief</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            if (editingNoteId === req.id) {
                              setEditingNoteId(null);
                            } else {
                              setEditingNoteId(req.id);
                              setNoteDraft(req.review_note || '');
                            }
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-blue-600"
                        >
                          <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{req.review_note ? 'Edit Note' : 'Note'}</span>
                        </button>
                      </div>
                    </div>

                    {editingNoteId === req.id && (
                      <div
                        className="mt-2 flex gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="text"
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="Add verification or client-call note..."
                          className="flex-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs focus:border-blue-600 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={updatingReqId === req.id}
                          onClick={() => handleSaveNote(req)}
                          className="rounded-md bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700"
                        >
                          Save
                        </button>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
