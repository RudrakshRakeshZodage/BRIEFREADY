import { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Loader2, MessageSquareReply, Sparkles } from 'lucide-react';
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
      className="no-print glass-panel rounded-2xl overflow-hidden animate-fade-in-up"
    >
      <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-indigo-500/15 border border-indigo-400/30 p-2 text-indigo-300 mt-0.5">
            <MessageSquareReply className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 id="followup-heading" className="text-sm font-semibold text-[#252B37]">
                Add Client Follow-Up Reply
              </h3>
              <span className="rounded-full bg-[#EDE7DC]/80 px-2 py-0.5 text-[11px] font-mono text-[#3f4652]">
                v{analysis.version}
              </span>
              {analysis.revisions && analysis.revisions.length > 1 && (
                <span className="rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  Updated
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#5e636b]">
              Got answers from your client? Paste their reply to automatically update <code className="text-[#8C7A5B]">To be confirmed</code> fields.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="btn-secondary !py-2 !px-3.5 text-xs shrink-0"
        >
          <span>{isOpen ? 'Hide' : 'Paste Client Reply'}</span>
          {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {isOpen && (
        <div className="border-t border-[#BEAF92]/45 bg-[#F3EFE8]/90 px-5 py-4 space-y-3 animate-fade-in-up">
          {!canUseFollowUp ? (
            <p className="text-xs text-amber-700">
              Enable &ldquo;Save to Project History&rdquo; when running an analysis to use follow-up updates.
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#3f4652]">Client&apos;s Reply Message</span>
                <button
                  type="button"
                  onClick={() => setReplyText(SAMPLE_FOLLOWUP_REPLY)}
                  className="inline-flex items-center gap-1 text-xs text-[#8C7A5B] hover:text-[#6e5f45] transition-colors"
                >
                  <Sparkles className="h-3 w-3" />
                  Load sample reply
                </button>
              </div>

              <textarea
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                rows={4}
                disabled={isSubmitting}
                placeholder="Paste the client's follow-up email or message here..."
                className="glass-input w-full rounded-xl p-3 text-sm evidence-scroll"
              />

              {error && (
                <p className="text-xs text-rose-700" role="alert">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] text-[#5e636b]">
                  {redactPii ? 'Sensitive info masking enabled' : 'Masking disabled'}
                </span>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isSubmitting || replyText.trim().length < 10}
                  className="btn-primary !py-2 !px-4 text-xs"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Updating Brief...
                    </>
                  ) : (
                    <>
                      <span>Update Scoping Brief</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
