import { useEffect, useState } from 'react';
import { Check, Copy, FileCheck, Printer } from 'lucide-react';

function buildProposalText(title, brief, deliverables, costEstimate, timelineData) {
  const confirmedList = (brief?.confirmed_scope || []).join('\n- ');
  const deliverablesList = (deliverables || []).map((d) => `- ${d.title}`).join('\n') || '- To be confirmed';
  const totalCost = costEstimate?.total ? `${costEstimate.currency || '$'}${costEstimate.total.toLocaleString()}` : brief?.budget || 'To be confirmed';
  const totalTimeline = timelineData?.totalDays ? `${timelineData.totalDays} days (estimated)` : brief?.timeline || 'To be confirmed';

  return `# Project Proposal: ${title || 'Untitled Project'}

## 1. Project Introduction
${brief?.project_overview || 'To be confirmed'}

## 2. Confirmed Client Requirements & Scope
- ${confirmedList || 'To be confirmed'}

## 3. Deliverables
${deliverablesList}

## 4. Estimated Timeline
${totalTimeline}

## 5. Estimated Budget
${totalCost} (Editable estimate subject to final scope confirmation)

## 6. Terms & Assumptions
- Work will proceed based on the confirmed requirements above.
- Any unresolved items marked "To be confirmed" will be finalised before execution.

## 7. Next Steps
1. Review and confirm open clarification questions.
2. Approve timeline and budget estimate.
3. Kick off Phase 1.`;
}

export default function ProposalGenerator({
  title,
  brief,
  deliverables,
  costEstimate,
  timelineData,
}) {
  const [proposalText, setProposalText] = useState(() =>
    buildProposalText(title, brief, deliverables, costEstimate, timelineData)
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setProposalText(buildProposalText(title, brief, deliverables, costEstimate, timelineData));
  }, [title, brief, deliverables, costEstimate, timelineData]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(proposalText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="glass-panel-elevated print-full rounded-2xl overflow-hidden animate-fade-in-up">
      <div className="flex flex-col gap-3 border-b border-[#E6E1D6] dark:border-[#263248] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#AC8E4C]/30 dark:border-[#C5A461]/35 bg-[#FAF6EC] dark:bg-[#1C273D] text-[#AC8E4C] dark:text-[#D1B16A]">
            <FileCheck className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
          </span>
          <div>
            <h3 className="font-serif text-lg font-bold text-[#192231] dark:text-[#F2EFE8]">Client Proposal Generator</h3>
            <p className="text-xs text-[#5e636b] dark:text-[#9CA6B8]">
              Generated from your confirmed brief, deliverables, timeline, and cost estimate.
            </p>
          </div>
        </div>

        <div className="no-print flex items-center gap-2">
          <button type="button" onClick={handleCopy} className="btn-secondary !py-1.5 !px-3 text-xs">
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Proposal'}</span>
          </button>
          <button type="button" onClick={() => window.print()} className="btn-primary !py-1.5 !px-3.5 text-xs">
            <Printer className="h-3.5 w-3.5" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      <div className="p-5">
        <textarea
          value={proposalText}
          onChange={(e) => setProposalText(e.target.value)}
          rows={18}
          className="glass-input w-full rounded-xl p-4 text-sm font-mono leading-relaxed evidence-scroll"
          aria-label="Editable client proposal"
        />
      </div>
    </section>
  );
}
