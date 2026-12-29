import { useState } from 'react';
import { Check, CheckSquare, Copy, Quote, ShieldCheck } from 'lucide-react';
import { formatDeliverablesText } from '../utils/formatters';

export default function DeliverablesChecklist({
  title,
  deliverables,
  onToggleDeliverable,
  onSaveNotes,
}) {
  const [notesDraft, setNotesDraft] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [copied, setCopied] = useState(false);

  const completedCount = deliverables.filter((d) => d.completed).length;
  const pct = deliverables.length
    ? Math.round((completedCount / deliverables.length) * 100)
    : 0;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(formatDeliverablesText(title, deliverables));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleNoteBlur = async (item) => {
    const draftValue = notesDraft[item.id];
    if (draftValue === undefined || draftValue === item.notes) return;
    setSavingId(item.id);
    try {
      await onSaveNotes(item.id, draftValue);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Confirmed Deliverables Checklist
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Includes verified CONFIRMED deliverables only. Unclear or missing items are excluded.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 self-start rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 sm:self-auto"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>Copied Checklist</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy Checklist</span>
            </>
          )}
        </button>
      </div>

      <div className="p-5">
        {deliverables.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
            <CheckSquare className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
            <h4 className="mt-2 text-sm font-semibold text-slate-800">
              No Confirmed Deliverables Verified Yet
            </h4>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
              The client message did not include concrete, verbatim-verified deliverables.
              Use the prioritised clarification questions to confirm deliverables before committing.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                <span>
                  Progress: {completedCount} of {deliverables.length} deliverables completed
                </span>
                <span className="font-mono font-semibold text-slate-900">{pct}%</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            <ul className="space-y-3">
              {deliverables.map((item) => {
                const currentNote =
                  notesDraft[item.id] !== undefined ? notesDraft[item.id] : item.notes;
                return (
                  <li
                    key={item.id}
                    className={`rounded-lg border p-3.5 transition ${
                      item.completed
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        id={`del-${item.id}`}
                        type="checkbox"
                        checked={item.completed}
                        onChange={(e) => onToggleDeliverable(item.id, e.target.checked)}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                      />
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <label
                            htmlFor={`del-${item.id}`}
                            className={`cursor-pointer text-sm font-semibold ${
                              item.completed
                                ? 'text-slate-500 line-through'
                                : 'text-slate-900'
                            }`}
                          >
                            {item.title}
                          </label>
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700">
                            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                            <span>Confirmed Quote</span>
                          </span>
                        </div>

                        <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-600">
                          <Quote className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                          <span className="font-mono italic">&ldquo;{item.evidence_quote}&rdquo;</span>
                        </div>

                        <div className="mt-2.5">
                          <input
                            type="text"
                            value={currentNote}
                            onChange={(e) =>
                              setNotesDraft((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            onBlur={() => handleNoteBlur(item)}
                            placeholder="Add delivery notes (auto-saves on blur)..."
                            className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                          />
                          {savingId === item.id && (
                            <span className="mt-1 block text-[11px] text-slate-500">
                              Saving note...
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
