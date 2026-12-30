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
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#AC8E4C]/30 dark:border-[#C5A461]/35 bg-[#FAF6EC] dark:bg-[#1C273D] text-[#AC8E4C] dark:text-[#D1B16A] mt-0.5">
            <MessageSquareReply className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 id="followup-heading" className="font-serif text-base font-bold text-[#192231] dark:text-[#F2EFE8]">
                Add Client Follow-Up Reply
              </h3>
              <span className="rounded-full bg-[#EDE7DC]/80 dark:bg-[#1E2940] px-2 py-0.5 text-[11px] font-mono text-[#3f4652] dark:text-[#CBD3E0]">
                v{analysis.version}
              </span>
              {analysis.revisions && analysis.revisions.length > 1 && (
                <span className="rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  Updated
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#5e636b] dark:text-[#9CA6B8]">
              Got answers from your client? Paste their reply to automatically update{' '}
              <code className="text-[#8C7A5B] dark:text-[#D1B16A]">To be confirmed</code> fields.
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
        <div className="border-t border-[#E6E1D6] dark:border-[#263248] bg-[#FAF9F6] dark:bg-[#101726] px-5 py-4 space-y-3 animate-fade-in-up">
          {!canUseFollowUp ? (
            <p className="text-xs text-amber-700 dark:text-amber-300">
              Enable &ldquo;Save to SQLite&rdquo; when running an analysis to use follow-up updates.
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#3f4652] dark:text-[#CBD3E0]">
                  Client&apos;s Reply Message
                </span>
                <button
                  type="button"
                  onClick={() => setReplyText(SAMPLE_FOLLOWUP_REPLY)}
                  className="inline-flex items-center gap-1 text-xs text-[#AC8E4C] dark:text-[#D1B16A] hover:underline transition-colors"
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
                <p className="text-xs text-rose-700 dark:text-rose-300" role="alert">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] text-[#5e636b] dark:text-[#9CA6B8]">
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
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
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
