import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Quote,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

const CLASSIFICATION_STYLES = {
  CONFIRMED: {
    badge: 'border-emerald-400/30 bg-emerald-500/15 text-emerald-700',
    cardBorder: 'border-l-emerald-400',
    mark: 'bg-emerald-500/20 text-emerald-100 border-b border-emerald-400/70 rounded-sm px-0.5',
    activeMark: 'bg-emerald-500/40 text-[#252B37] ring-2 ring-cyan-400 rounded-sm px-0.5',
    icon: CheckCircle2,
    label: 'Confirmed',
  },
  UNCLEAR: {
    badge: 'border-amber-400/30 bg-amber-500/15 text-amber-700',
    cardBorder: 'border-l-amber-400',
    mark: 'bg-amber-500/20 text-amber-100 border-b border-amber-400/70 rounded-sm px-0.5',
    activeMark: 'bg-amber-500/40 text-[#252B37] ring-2 ring-cyan-400 rounded-sm px-0.5',
    icon: AlertTriangle,
    label: 'Unclear',
  },
  MISSING: {
    badge: 'border-rose-400/30 bg-rose-500/15 text-rose-700',
    cardBorder: 'border-l-rose-400',
    mark: '',
    activeMark: '',
    icon: AlertCircle,
    label: 'Missing',
  },
};

const CATEGORY_LABELS = {
  project_description: 'Project Overview',
  feature: 'Feature',
  deliverable: 'Deliverable',
  timeline: 'Timeline',
  budget: 'Budget',
  responsibility: 'Responsibility',
  technical_constraint: 'Constraint',
  acceptance_criteria: 'Acceptance Criteria',
  target_audience: 'Target Audience',
  other: 'Other',
};

export default function SplitEvidenceWorkspace({
  analysis,
  activeReqId,
  onSelectRequirement,
  onUpdateRequirement,
  onConfirmToBrief,
  onRerunFresh,
  isRerunning,
}) {
  const [filterTab, setFilterTab] = useState('ALL');
  const [expandedQuotes, setExpandedQuotes] = useState({});
  const markRefs = useRef({});

  const counts = useMemo(() => {
    const reqs = analysis.requirements || [];
    return {
      ALL: reqs.length,
      CONFIRMED: reqs.filter((r) => r.classification === 'CONFIRMED').length,
      UNCLEAR: reqs.filter((r) => r.classification === 'UNCLEAR').length,
      MISSING: reqs.filter((r) => r.classification === 'MISSING').length,
    };
  }, [analysis.requirements]);

  const filteredReqs = useMemo(() => {
    const reqs = analysis.requirements || [];
    if (filterTab === 'ALL') return reqs;
    return reqs.filter((r) => r.classification === filterTab);
  }, [analysis.requirements, filterTab]);

  useEffect(() => {
    if (activeReqId && markRefs.current[activeReqId]) {
      markRefs.current[activeReqId].scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeReqId]);

  const toggleQuote = (id, e) => {
    e.stopPropagation();
    setExpandedQuotes((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Build highlighted segments from raw_text
  const textSegments = useMemo(() => {
    const text = analysis.raw_text || '';
    const spans = (analysis.requirements || [])
      .filter(
        (r) =>
          r.classification !== 'MISSING' &&
          typeof r.start_index === 'number' &&
          typeof r.end_index === 'number' &&
          r.start_index >= 0 &&
          r.end_index > r.start_index &&
          r.end_index <= text.length
      )
      .sort((a, b) => a.start_index - b.start_index);

    const segments = [];
    let cursor = 0;
    for (const req of spans) {
      if (req.start_index < cursor) continue; // skip overlapping
      if (req.start_index > cursor) {
        segments.push({ text: text.slice(cursor, req.start_index), req: null });
      }
      segments.push({ text: text.slice(req.start_index, req.end_index), req });
      cursor = req.end_index;
    }
    if (cursor < text.length) {
      segments.push({ text: text.slice(cursor), req: null });
    }
    return segments;
  }, [analysis.raw_text, analysis.requirements]);

  return (
    <section className="glass-panel-elevated rounded-2xl overflow-hidden animate-fade-in-up">
      {/* Top Summary Bar */}
      <div className="flex flex-col gap-3 border-b border-[#BEAF92]/45 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-cyan-400" />
            <h2 className="text-base font-bold text-[#252B37]">
              {analysis.title || 'Requirement Analysis'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
            <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-emerald-700">
              {counts.CONFIRMED} Confirmed
            </span>
            <span className="rounded-full border border-amber-400/30 bg-amber-500/15 px-2.5 py-0.5 text-amber-700">
              {counts.UNCLEAR} Unclear
            </span>
            <span className="rounded-full border border-rose-400/30 bg-rose-500/15 px-2.5 py-0.5 text-rose-700">
              {counts.MISSING} Missing
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onRerunFresh}
          disabled={isRerunning}
          className="btn-secondary !py-1.5 !px-3 text-xs self-start sm:self-auto"
          title="Re-analyse request"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRerunning ? 'animate-spin' : ''}`} />
          <span>Re-analyse</span>
        </button>
      </div>

      {/* Split Pane */}
      <div className="grid lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#BEAF92]/35">
        {/* Left: Original Request with Live Evidence Highlights */}
        <div className="lg:col-span-5 p-5 bg-[#F3EFE8]/90">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5e636b]">
              Original Client Request
            </h3>
            <span className="text-[11px] text-[#5e636b]">Click any card to highlight</span>
          </div>
          <div className="glass-card rounded-xl p-4 max-h-[520px] overflow-y-auto evidence-scroll text-sm leading-relaxed text-[#252B37] whitespace-pre-wrap">
            {textSegments.map((seg, i) => {
              if (!seg.req) return <span key={i}>{seg.text}</span>;
              const style = CLASSIFICATION_STYLES[seg.req.classification] || CLASSIFICATION_STYLES.CONFIRMED;
              const isActive = seg.req.id === activeReqId;
              return (
                <mark
                  key={seg.req.id}
                  ref={(el) => {
                    if (el) markRefs.current[seg.req.id] = el;
                  }}
                  onClick={() => onSelectRequirement(seg.req.id)}
                  className={`cursor-pointer transition-all ${
                    isActive ? style.activeMark : style.mark
                  }`}
                >
                  {seg.text}
                </mark>
              );
            })}
          </div>
        </div>

        {/* Right: Scannable Requirement Cards */}
        <div className="lg:col-span-7 p-5">
          {/* Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 mb-4">
            {['ALL', 'CONFIRMED', 'UNCLEAR', 'MISSING'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterTab(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  filterTab === tab
                    ? 'bg-white/15 text-[#252B37] border border-[#BEAF92]/45'
                    : 'text-[#5e636b] hover:bg-[#EDE7DC]/70 hover:text-[#252B37]'
                }`}
              >
                {tab === 'ALL' ? 'All' : CLASSIFICATION_STYLES[tab].label} ({counts[tab]})
              </button>
            ))}
          </div>

          {/* Cards List */}
          <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1 evidence-scroll">
            {filteredReqs.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#5e636b]">
                No requirements in this category.
              </p>
            ) : (
              filteredReqs.map((req) => {
                const style = CLASSIFICATION_STYLES[req.classification] || CLASSIFICATION_STYLES.MISSING;
                const Icon = style.icon;
                const isActive = req.id === activeReqId;
                const isQuoteOpen = !!expandedQuotes[req.id];

                return (
                  <div
                    key={req.id}
                    onClick={() => onSelectRequirement(req.id)}
                    className={`glass-card rounded-xl p-3.5 border-l-2 ${style.cardBorder} cursor-pointer ${
                      isActive ? '!bg-[#EDE7DC]/70 !border-[#BEAF92]/45' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${style.badge}`}
                        >
                          <Icon className="h-3 w-3" />
                          {style.label}
                        </span>
                        <span className="rounded-md bg-[#EDE7DC]/70 px-2 py-0.5 text-[11px] text-[#3f4652]">
                          {CATEGORY_LABELS[req.category] || req.category}
                        </span>
                      </div>

                      {/* Quick Actions */}
                      <div className="flex items-center gap-1.5">
                        {req.classification !== 'CONFIRMED' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onConfirmToBrief(req);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-500/20 transition-colors"
                            title="Confirm and add to project brief"
                          >
                            <span>Confirm</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        )}
                        {req.classification === 'CONFIRMED' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onUpdateRequirement(req.id, {
                                classification: 'UNCLEAR',
                                human_reviewed: true,
                              });
                            }}
                            className="rounded-lg border border-[#BEAF92]/45 bg-[#EDE7DC]/70 px-2 py-1 text-[11px] text-[#5e636b] hover:text-amber-700 transition-colors"
                          >
                            Mark Unclear
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="mt-2 text-sm font-semibold text-[#252B37]">{req.title}</p>
                    {req.explanation && (
                      <p className="mt-1 text-xs text-[#3f4652] leading-relaxed">{req.explanation}</p>
                    )}

                    {/* Expandable Supporting Quote */}
                    {req.evidence_quote && (
                      <div className="mt-2.5">
                        <button
                          type="button"
                          onClick={(e) => toggleQuote(req.id, e)}
                          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#8C7A5B] hover:text-[#6e5f45] transition-colors"
                        >
                          <Quote className="h-3 w-3" />
                          <span>{isQuoteOpen ? 'Hide supporting quote' : 'View supporting quote'}</span>
                          {isQuoteOpen ? (
                            <ChevronUp className="h-3 w-3" />
                          ) : (
                            <ChevronDown className="h-3 w-3" />
                          )}
                        </button>
                        {isQuoteOpen && (
                          <div className="mt-1.5 rounded-lg bg-[#F3EFE8]/90 border border-[#BEAF92]/45 px-3 py-2 text-xs text-[#3f4652] italic">
                            &ldquo;{req.evidence_quote}&rdquo;
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
