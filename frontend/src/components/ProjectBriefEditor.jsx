import { useEffect, useState } from 'react';
import { Check, Copy, Download, FileText, Plus, Printer, Save, Trash2 } from 'lucide-react';
import { formatProjectBriefText } from '../utils/formatters';

function isToBeConfirmed(val) {
  return !val || val.trim().toLowerCase() === 'to be confirmed';
}

function normalizeBriefPayload(draft) {
  const normalized = {
    ...draft,
    project_overview: draft.project_overview.trim() || 'To be confirmed',
    timeline: draft.timeline.trim() || 'To be confirmed',
    budget: draft.budget.trim() || 'To be confirmed',
    confirmed_scope: draft.confirmed_scope.map((s) => s.trim()).filter(Boolean),
    features: draft.features.map((s) => s.trim()).filter(Boolean),
    deliverables: draft.deliverables.map((s) => s.trim()).filter(Boolean),
    responsibilities: draft.responsibilities.map((s) => s.trim()).filter(Boolean),
    technical_constraints: draft.technical_constraints.map((s) => s.trim()).filter(Boolean),
    acceptance_criteria: draft.acceptance_criteria.map((s) => s.trim()).filter(Boolean),
  };
  for (const key of [
    'confirmed_scope',
    'features',
    'deliverables',
    'responsibilities',
    'technical_constraints',
    'acceptance_criteria',
  ]) {
    if (normalized[key].length === 0) normalized[key] = ['To be confirmed'];
  }
  return normalized;
}

function ListSectionEditor({ label, items, onChange }) {
  const safeItems = items && items.length ? items : ['To be confirmed'];

  const handleItemChange = (index, value) => {
    const next = [...safeItems];
    next[index] = value;
    onChange(next);
  };

  const handleAdd = () => {
    const filtered = safeItems.filter((item) => !isToBeConfirmed(item));
    onChange([...filtered, '']);
  };

  const handleRemove = (index) => {
    const next = safeItems.filter((_, i) => i !== index);
    onChange(next.length ? next : ['To be confirmed']);
  };

  return (
    <div className="glass-card rounded-xl p-4 space-y-2.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold uppercase tracking-wider text-[#3f4652] dark:text-[#CBD3E0]">
          {label}
        </label>
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex items-center gap-1 rounded-lg bg-[#EDE7DC]/70 dark:bg-[#1E2940] border border-[#BEAF92]/45 dark:border-[#32415C] px-2 py-1 text-[11px] font-medium text-[#8C7A5B] dark:text-[#D1B16A] hover:bg-[#EDE7DC] dark:hover:bg-[#263552] transition-colors"
        >
          <Plus className="h-3 w-3" />
          Add
        </button>
      </div>
      <div className="space-y-2">
        {safeItems.map((item, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <input
              type="text"
              value={item}
              onChange={(e) => handleItemChange(idx, e.target.value)}
              className={`glass-input w-full rounded-lg px-3 py-2 text-sm ${
                isToBeConfirmed(item) ? 'italic text-amber-700/90 dark:text-amber-300' : ''
              }`}
            />
            <button
              type="button"
              onClick={() => handleRemove(idx)}
              aria-label={`Remove ${label} item`}
              className="rounded-lg p-2 text-[#5e636b] dark:text-[#8E99AD] hover:bg-rose-500/15 hover:text-rose-700 dark:hover:text-rose-300 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ProjectBriefEditor({
  analysisId,
  title,
  brief,
  savedToDb,
  onSaveBrief,
}) {
  const [draft, setDraft] = useState(brief);
  const [isSaving, setIsSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setDraft(brief);
  }, [brief, analysisId]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const normalized = normalizeBriefPayload(draft);
      await onSaveBrief(normalized);
      setDraft(normalized);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2000);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(formatProjectBriefText(title, draft));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const content = formatProjectBriefText(title, draft);
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(title || 'project-brief').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="glass-panel-elevated print-full rounded-2xl overflow-hidden animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#E6E1D6] dark:border-[#263248] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#AC8E4C]/30 dark:border-[#C5A461]/35 bg-[#FAF6EC] dark:bg-[#1C273D] text-[#AC8E4C] dark:text-[#D1B16A] mt-0.5">
            <FileText className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
          </span>
          <div>
            <h3 className="font-serif text-lg font-bold text-[#192231] dark:text-[#F2EFE8]">Editable Project Brief</h3>
            <p className="mt-0.5 text-xs text-[#5e636b] dark:text-[#9CA6B8]">
              Built strictly from confirmed requirements. Unresolved fields remain{' '}
              <code className="text-amber-700 dark:text-amber-300">To be confirmed</code>.
            </p>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleCopy} className="btn-secondary !py-1.5 !px-3 text-xs">
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Brief'}</span>
          </button>
          <button type="button" onClick={handleDownload} className="btn-secondary !py-1.5 !px-3 text-xs">
            <Download className="h-3.5 w-3.5" />
            <span>Export .md</span>
          </button>
          <button type="button" onClick={() => window.print()} className="btn-secondary !py-1.5 !px-3 text-xs">
            <Printer className="h-3.5 w-3.5" />
            <span>Print</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="btn-primary !py-1.5 !px-3.5 text-xs"
          >
            {savedToast ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Saved</span>
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{savedToDb ? 'Save Changes' : 'Apply Edits'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Form Body */}
      <div className="p-5 space-y-5">
        <div className="glass-card rounded-xl p-4 space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#3f4652] dark:text-[#CBD3E0]">
            Project Overview
          </label>
          <textarea
            rows={3}
            value={draft.project_overview || ''}
            onChange={(e) => setDraft({ ...draft, project_overview: e.target.value })}
            className="glass-input w-full rounded-lg p-3 text-sm leading-relaxed"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="glass-card rounded-xl p-4 space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#3f4652] dark:text-[#CBD3E0]">
              Timeline
            </label>
            <input
              type="text"
              value={draft.timeline || ''}
              onChange={(e) => setDraft({ ...draft, timeline: e.target.value })}
              className={`glass-input w-full rounded-lg px-3 py-2 text-sm ${
                isToBeConfirmed(draft.timeline) ? 'italic text-amber-700/90 dark:text-amber-300' : ''
              }`}
            />
          </div>
          <div className="glass-card rounded-xl p-4 space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#3f4652] dark:text-[#CBD3E0]">
              Budget
            </label>
            <input
              type="text"
              value={draft.budget || ''}
              onChange={(e) => setDraft({ ...draft, budget: e.target.value })}
              className={`glass-input w-full rounded-lg px-3 py-2 text-sm ${
                isToBeConfirmed(draft.budget) ? 'italic text-amber-700/90 dark:text-amber-300' : ''
              }`}
            />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <ListSectionEditor
            label="Confirmed Scope"
            items={draft.confirmed_scope}
            onChange={(val) => setDraft({ ...draft, confirmed_scope: val })}
          />
          <ListSectionEditor
            label="Features"
            items={draft.features}
            onChange={(val) => setDraft({ ...draft, features: val })}
          />
          <ListSectionEditor
            label="Deliverables"
            items={draft.deliverables}
            onChange={(val) => setDraft({ ...draft, deliverables: val })}
          />
          <ListSectionEditor
            label="Responsibilities"
            items={draft.responsibilities}
            onChange={(val) => setDraft({ ...draft, responsibilities: val })}
          />
          <ListSectionEditor
            label="Technical Constraints"
            items={draft.technical_constraints}
            onChange={(val) => setDraft({ ...draft, technical_constraints: val })}
          />
          <ListSectionEditor
            label="Acceptance Criteria"
            items={draft.acceptance_criteria}
            onChange={(val) => setDraft({ ...draft, acceptance_criteria: val })}
          />
        </div>
      </div>
    </section>
  );
}
