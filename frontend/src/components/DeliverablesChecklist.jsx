import { useState } from 'react';
import { Check, CheckSquare, Copy, Pencil, Plus, Quote, Trash2, X } from 'lucide-react';
import { formatDeliverablesText } from '../utils/formatters';

export default function DeliverablesChecklist({
  title,
  deliverables,
  onToggleDeliverable,
  onSaveNotes,
  onAddDeliverable,
  onEditDeliverableTitle,
  onDeleteDeliverable,
}) {
  const [notesDraft, setNotesDraft] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [copied, setCopied] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const completedCount = deliverables.filter((d) => d.completed).length;
  const pct = deliverables.length
    ? Math.round((completedCount / deliverables.length) * 100)
    : 0;

  const showFeedback = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 2200);
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(formatDeliverablesText(title, deliverables));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAdd = async () => {
    const trimmed = newTitle.trim();
    if (!trimmed) {
      setErrorMsg('Please enter a deliverable name.');
      return;
    }
    setIsAdding(true);
    setErrorMsg('');
    try {
      await onAddDeliverable(trimmed);
      setNewTitle('');
      showFeedback('Deliverable added');
    } catch (err) {
      setErrorMsg(err?.message || 'Could not add deliverable.');
    } finally {
      setIsAdding(false);
    }
  };

  const handleSaveEdit = async (id) => {
    const trimmed = editTitle.trim();
    if (!trimmed) {
      setErrorMsg('Deliverable name cannot be empty.');
      return;
    }
    setErrorMsg('');
    try {
      await onEditDeliverableTitle(id, trimmed);
      setEditingId(null);
      showFeedback('Deliverable updated');
    } catch (err) {
      setErrorMsg(err?.message || 'Could not update deliverable.');
    }
  };

  const handleDelete = async (id) => {
    setErrorMsg('');
    try {
      await onDeleteDeliverable(id);
      setConfirmDeleteId(null);
      showFeedback('Deliverable deleted');
    } catch (err) {
      setErrorMsg(err?.message || 'Could not delete deliverable.');
    }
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
    <section className="glass-panel-elevated rounded-2xl overflow-hidden animate-fade-in-up">
      <div className="flex flex-col gap-3 border-b border-[#BEAF92]/45 dark:border-[#263248] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#AC8E4C]/30 dark:border-[#C2A15B]/35 bg-[#FAF6EC] dark:bg-[#192338] text-[#AC8E4C] dark:text-[#D1B16A]">
              <CheckSquare className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
            </span>
            <h3 className="font-serif text-lg font-bold text-[#192231] dark:text-[#F2EFE8]">Deliverables Checklist</h3>
            {feedback && (
              <span className="rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                {feedback}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[#5e636b] dark:text-[#9CA6B8]">
            {completedCount} of {deliverables.length} completed
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-[#3f4652] dark:text-[#CBD3E0]">
            <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">{pct}%</span>
            <div className="h-2 w-24 overflow-hidden rounded-full bg-[#EDE7DC]/80 dark:bg-[#1E2940]">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          <button type="button" onClick={handleCopy} className="btn-secondary !py-1.5 !px-3 text-xs">
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy List'}</span>
          </button>
        </div>
      </div>

      <div className="p-5 space-y-4">
        {/* Add Custom Deliverable */}
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => {
              setNewTitle(e.target.value);
              if (errorMsg) setErrorMsg('');
            }}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            placeholder="Add a custom deliverable..."
            disabled={isAdding}
            className="glass-input flex-1 rounded-xl px-3.5 py-2 text-sm"
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={isAdding}
            className="btn-primary !py-2 !px-4 text-xs shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{isAdding ? 'Adding...' : 'Add Deliverable'}</span>
          </button>
        </div>

        {errorMsg && (
          <p className="text-xs text-rose-700 dark:text-rose-400" role="alert">
            {errorMsg}
          </p>
        )}

        {deliverables.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#5e636b] dark:text-[#9CA6B8]">
            No deliverables yet. Add one above to start tracking.
          </p>
        ) : (
          <div className="space-y-3">
            {deliverables.map((item) => {
              const noteVal = notesDraft[item.id] ?? item.notes ?? '';
              const isEditing = editingId === item.id;
              return (
                <div
                  key={item.id}
                  className={`glass-card rounded-xl p-4 transition-all ${
                    item.completed ? 'opacity-75 border-emerald-500/25' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={!!item.completed}
                      onChange={(e) => onToggleDeliverable(item.id, e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-[#BEAF92]/45 bg-slate-900 text-emerald-500 focus:ring-emerald-500/30 cursor-pointer"
                      aria-label={`Mark ${item.title} as completed`}
                    />
                    <div className="flex-1 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5 flex-1">
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              onKeyDown={(e) => e.key === 'Enter' && handleSaveEdit(item.id)}
                              autoFocus
                              className="glass-input flex-1 rounded-lg px-2.5 py-1 text-sm"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(item.id)}
                              className="rounded-lg p-1.5 text-emerald-400 hover:bg-emerald-500/15"
                              aria-label="Save deliverable name"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="rounded-lg p-1.5 text-[#5e636b] hover:bg-[#EDE7DC]/80"
                              aria-label="Cancel edit"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <p
                            className={`text-sm font-medium ${
                              item.completed ? 'line-through text-[#5e636b] dark:text-[#7B8599]' : 'text-[#192231] dark:text-[#F2EFE8]'
                            }`}
                          >
                            {item.title}
                          </p>
                        )}

                        {!isEditing && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(item.id);
                                setEditTitle(item.title);
                              }}
                              className="rounded-lg p-1.5 text-[#5e636b] dark:text-[#9CA6B8] hover:bg-[#EDE7DC]/80 dark:hover:bg-[#23314D] hover:text-[#AC8E4C] dark:hover:text-[#D1B16A]"
                              aria-label={`Edit ${item.title}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>

                            {confirmDeleteId === item.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleDelete(item.id)}
                                  className="rounded bg-rose-500/20 px-2 py-1 text-[10px] font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-500/30"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded bg-[#EDE7DC]/80 dark:bg-[#23314D] px-2 py-1 text-[10px] text-[#3f4652] dark:text-[#CBD3E0]"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                className="rounded-lg p-1.5 text-[#5e636b] dark:text-[#9CA6B8] hover:bg-rose-500/15 hover:text-rose-700 dark:hover:text-rose-300"
                                aria-label={`Delete ${item.title}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {item.evidence_quote && (
                        <div className="flex items-start gap-1.5 text-xs text-[#5e636b] dark:text-[#9CA6B8] italic">
                          <Quote className="h-3 w-3 shrink-0 text-emerald-500 dark:text-emerald-400 mt-0.5" />
                          <span>&ldquo;{item.evidence_quote}&rdquo;</span>
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={noteVal}
                          onChange={(e) =>
                            setNotesDraft((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          onBlur={() => handleNoteBlur(item)}
                          placeholder="Add implementation note..."
                          className="glass-input w-full rounded-lg px-3 py-1.5 text-xs"
                        />
                        {savingId === item.id && (
                          <span className="text-[11px] text-[#8C7A5B] shrink-0">Saving...</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
