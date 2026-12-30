import { useState } from 'react';
import { Check, Copy, HelpCircle, Mail } from 'lucide-react';
import {
  formatClarificationQuestionsText,
  formatPoliteClientReply,
} from '../utils/formatters';

const PRIORITY_STYLES = {
  CRITICAL: {
    badge: 'border-rose-400/30 bg-rose-500/15 text-rose-700 dark:text-rose-300',
    border: 'border-l-2 border-l-rose-400',
  },
  HIGH: {
    badge: 'border-amber-400/30 bg-amber-500/15 text-amber-700 dark:text-amber-300',
    border: 'border-l-2 border-l-amber-400',
  },
  MEDIUM: {
    badge: 'border-slate-400/30 bg-[#EDE7DC]/80 dark:bg-[#1E2940] text-[#3f4652] dark:text-[#CBD3E0]',
    border: 'border-l-2 border-l-slate-400',
  },
};

export default function ClarificationQuestions({
  title,
  brief,
  questions,
  onToggleResolved,
}) {
  const [copiedMode, setCopiedMode] = useState(null);

  const handleCopyQuestions = async () => {
    await navigator.clipboard.writeText(formatClarificationQuestionsText(title, questions));
    setCopiedMode('questions');
    setTimeout(() => setCopiedMode(null), 2000);
  };

  const handleCopyReply = async () => {
    await navigator.clipboard.writeText(formatPoliteClientReply(title, brief, questions));
    setCopiedMode('reply');
    setTimeout(() => setCopiedMode(null), 2000);
  };

  const openCount = questions.filter((q) => !q.resolved).length;

  return (
    <section className="glass-panel-elevated rounded-2xl overflow-hidden animate-fade-in-up">
      <div className="flex flex-col gap-3 border-b border-[#E6E1D6] dark:border-[#263248] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#AC8E4C]/30 dark:border-[#C5A461]/35 bg-[#FAF6EC] dark:bg-[#1C273D] text-[#AC8E4C] dark:text-[#D1B16A]">
              <HelpCircle className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
            </span>
            <h3 className="font-serif text-lg font-bold text-[#192231] dark:text-[#F2EFE8]">
              Prioritised Clarification Questions
            </h3>
            <span className="rounded-full bg-[#EDE7DC]/80 dark:bg-[#1E2940] px-2 py-0.5 text-[11px] font-medium text-[#3f4652] dark:text-[#CBD3E0]">
              {openCount} open
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#5e636b] dark:text-[#9CA6B8]">
            Ranked by impact on scope, cost, and timeline. Mark questions as answered once resolved.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyQuestions}
            className="btn-secondary !py-1.5 !px-3 text-xs"
          >
            {copiedMode === 'questions' ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copiedMode === 'questions' ? 'Copied' : 'Copy Questions'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyReply}
            className="btn-primary !py-1.5 !px-3.5 text-xs"
          >
            {copiedMode === 'reply' ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Mail className="h-3.5 w-3.5" />
            )}
            <span>{copiedMode === 'reply' ? 'Copied Reply' : 'Copy Client Email'}</span>
          </button>
        </div>
      </div>

      <div className="p-5 space-y-3">
        {questions.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#5e636b] dark:text-[#9CA6B8]">
            No clarification questions needed.
          </p>
        ) : (
          questions.map((q) => {
            const style = PRIORITY_STYLES[q.priority] || PRIORITY_STYLES.MEDIUM;
            return (
              <div
                key={q.id}
                className={`glass-card rounded-xl p-4 ${style.border} ${
                  q.resolved ? 'opacity-60' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={!!q.resolved}
                    onChange={(e) => onToggleResolved(q.id, e.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-[#BEAF92]/60 dark:border-[#32415C] bg-white dark:bg-[#192338] text-[#AC8E4C] dark:text-[#C2A15B] focus:ring-[#AC8E4C]/30 cursor-pointer"
                    aria-label="Mark question as answered"
                  />
                  <div className="flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${style.badge}`}
                      >
                        {q.priority || 'MEDIUM'}
                      </span>
                      {q.impact_area && (
                        <span className="text-[11px] text-[#5e636b] dark:text-[#9CA6B8]">{q.impact_area}</span>
                      )}
                    </div>
                    <p
                      className={`text-sm font-medium ${
                        q.resolved ? 'line-through text-[#5e636b] dark:text-[#7B8599]' : 'text-[#192231] dark:text-[#F2EFE8]'
                      }`}
                    >
                      {q.question}
                    </p>
                    {q.why_it_matters && (
                      <p className="text-xs text-[#5e636b] dark:text-[#9CA6B8] leading-relaxed">{q.why_it_matters}</p>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
