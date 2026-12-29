import { useState } from 'react';
import { ArrowRight, GitCommitHorizontal, Loader2, MessageSquareReply, Sparkles } from 'lucide-react';
import { SAMPLE_FOLLOWUP_REPLY } from '../data/sampleRequests';

export default function FollowUpReplyPanel({
  analysis,
  redactPii,
  isSubmitting,
  error,
  onSubmitFollowUp,
}) {
  const [replyText, setReplyText] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const canUseFollowUp = analysis.meta.saved_to_db;

  const handleSubmit = async () => {
    if (!replyText.trim() || replyText.trim().length < 10) return;
    const ok = await onSubmitFollowUp(replyText);
    if (ok) {
      setReplyText('');
    }
  };

  return (
    <section
      aria-labelledby="followup-heading"
      className="no-print rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <MessageSquareReply className="h-4 w-4 text-blue-600" aria-hidden="true" />
            <h3 id="followup-heading" className="text-sm font-semibold text-slate-900">
              Closed-Loop Client Reply Resolver (Revision v{analysis.version})
            </h3>
            {analysis.revisions && analysis.revisions.length > 1 && (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                Updated via Client Reply
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Paste the client&apos;s answer to your clarification questions to automatically upgrade{' '}
            <code className="font-mono">To be confirmed</code> fields with new verbatim quotes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          disabled={!canUseFollowUp}
          title={
            canUseFollowUp
              ? 'Paste client follow-up reply'
              : 'Enable SQLite session saving to track multi-round replies'
          }
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isOpen ? 'Hide Follow-Up Box' : 'Paste Client Reply (v1 → v2)'}</span>
        </button>
      </div>

      {/* Revision History Strip */}
      {analysis.revisions && analysis.revisions.length > 0 && (
        <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-3">
          <div className="flex flex-wrap items-center gap-2">
            {analysis.revisions.map((rev, idx) => (
              <div key={rev.version} className="flex items-center gap-2">
                <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                    <GitCommitHorizontal className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                    <span>
                      v{rev.version} ({rev.source_type === 'initial' ? 'Initial' : 'Reply'})
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                      {rev.coverage_pct}% Ready
                    </span>
                  </div>
                  <p className="mt-0.5 max-w-xs truncate text-[11px] text-slate-500" title={rev.summary_delta}>
                    {rev.summary_delta}
                  </p>
                </div>
                {idx < analysis.revisions.length - 1 && (
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {isOpen && canUseFollowUp && (
        <div className="border-t border-slate-200 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="followup-reply-input" className="text-xs font-semibold text-slate-700">
              Client&apos;s Reply Message
            </label>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setReplyText(SAMPLE_FOLLOWUP_REPLY)}
              className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Load Sample Client Reply
            </button>
          </div>

          <textarea
            id="followup-reply-input"
            rows={3}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            disabled={isSubmitting}
            placeholder="Paste the client's reply answering your timeline, budget, asset ownership, or acceptance questions..."
            className="mt-2 w-full rounded-lg border border-slate-300 bg-slate-50/50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
          />

          {error && (
            <p role="alert" className="mt-2 text-xs font-medium text-rose-700">
              {error}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500">
              {redactPii
                ? 'Privacy Shield ON: emails/phones/tokens masked before Groq.'
                : 'Privacy Shield OFF.'}
            </span>
            <button
              type="button"
              disabled={isSubmitting || replyText.trim().length < 10}
              onClick={handleSubmit}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Resolving v{analysis.version + 1} Brief...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Merge Reply into Brief (v{analysis.version + 1})</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
