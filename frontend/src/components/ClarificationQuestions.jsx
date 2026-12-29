import { useState } from 'react';
import { Check, Copy, Mail, MessageSquareWarning } from 'lucide-react';
import {
  formatClarificationQuestionsText,
  formatPoliteClientReply,
} from '../utils/formatters';

const PRIORITY_STYLES = {
  CRITICAL: {
    badge: 'border-rose-200 bg-rose-50 text-rose-800',
    border: 'border-l-4 border-l-rose-500',
  },
  HIGH: {
    badge: 'border-amber-200 bg-amber-50 text-amber-800',
    border: 'border-l-4 border-l-amber-500',
  },
  MEDIUM: {
    badge: 'border-slate-200 bg-slate-100 text-slate-700',
    border: 'border-l-4 border-l-slate-400',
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
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Prioritised Client Clarification Questions
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {openCount} open question{openCount === 1 ? '' : 's'} ranked by impact on scope,
            budget, and delivery before quoting.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyReply}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50"
          >
            {copiedMode === 'reply' ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                <span>Copied Client Reply</span>
              </>
            ) : (
              <>
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy Polite Client Reply</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCopyQuestions}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800"
          >
            {copiedMode === 'questions' ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>Copied Questions</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy Questions</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="p-5">
        {questions.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
            <MessageSquareWarning className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
            <p className="mt-2 font-medium">No clarification questions generated.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {questions.map((q) => {
              const pStyle = PRIORITY_STYLES[q.priority] || PRIORITY_STYLES.MEDIUM;
              return (
                <div
                  key={q.id}
                  className={`rounded-lg border border-slate-200 bg-white p-3.5 ${pStyle.border} ${
                    q.resolved ? 'opacity-65' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      id={`q-${q.id}`}
                      type="checkbox"
                      checked={q.resolved}
                      onChange={(e) => onToggleResolved(q.id, e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded border px-2 py-0.5 text-[11px] font-bold tracking-wide ${pStyle.badge}`}
                        >
                          {q.priority}
                        </span>
                        {q.linked_gap && (
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            Gap: {q.linked_gap}
                          </span>
                        )}
                        {q.resolved && (
                          <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                            Answered
                          </span>
                        )}
                      </div>

                      <label
                        htmlFor={`q-${q.id}`}
                        className={`mt-1.5 block cursor-pointer text-sm font-semibold ${
                          q.resolved ? 'text-slate-500 line-through' : 'text-slate-900'
                        }`}
                      >
                        {q.question}
                      </label>

                      {q.why_it_matters && (
                        <p className="mt-1 text-xs text-slate-600">
                          <span className="font-medium text-slate-700">Why it matters: </span>
                          {q.why_it_matters}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
