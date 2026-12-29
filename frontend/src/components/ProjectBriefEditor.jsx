import { useEffect, useState } from 'react';
import { Check, Copy, Plus, Save, Trash2 } from 'lucide-react';
import { formatProjectBriefText } from '../utils/formatters';

function isToBeConfirmed(val) {
  return !val || val.trim().toLowerCase() === 'to be confirmed';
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
    const next = safeItems.filter((_, idx) => idx !== index);
    onChange(next.length ? next : ['To be confirmed']);
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/40 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold uppercase tracking-wide text-slate-700">
          {label}
        </label>
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
        >
          <Plus className="h-3 w-3" aria-hidden="true" />
          <span>Add Item</span>
        </button>
      </div>

      <div className="mt-2.5 space-y-2">
        {safeItems.map((item, idx) => {
          const tbc = isToBeConfirmed(item);
          return (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={item}
                onChange={(e) => handleItemChange(idx, e.target.value)}
                className={`flex-1 rounded-md border px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 ${
                  tbc
                    ? 'border-amber-200 bg-amber-50/60 font-medium text-amber-900 focus:border-amber-400 focus:ring-amber-100'
                    : 'border-slate-300 bg-white text-slate-900 focus:border-blue-600 focus:ring-blue-100'
                }`}
              />
              {safeItems.length > 1 || !tbc ? (
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  aria-label={`Remove item ${idx + 1}`}
                  className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          );
        })}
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
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setDraft(brief);
    setIsDirty(false);
    setSaveFeedback('');
  }, [analysisId, brief]);

  const updateField = (field, value) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setIsDirty(true);
    setSaveFeedback('');
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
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
      await onSaveBrief(normalized);
      setIsDirty(false);
      setSaveFeedback(savedToDb ? 'Saved to SQLite' : 'Updated locally');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopy = async () => {
    const text = formatProjectBriefText(title, draft);
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Editable Project Brief (Confirmed Information Only)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Unresolved fields remain marked{' '}
            <code className="rounded bg-amber-50 px-1 py-0.5 font-mono text-amber-900">
              To be confirmed
            </code>
            . Edit any section directly before copying or saving.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {saveFeedback && (
            <span className="text-xs font-medium text-emerald-700">{saveFeedback}</span>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || !isDirty}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isSaving ? 'Saving...' : savedToDb ? 'Save to SQLite' : 'Apply Edits'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>Copied Brief</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy Brief</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="space-y-4 p-5">
        <div>
          <label
            htmlFor="brief-overview"
            className="text-xs font-semibold uppercase tracking-wide text-slate-700"
          >
            Project Overview
          </label>
          <textarea
            id="brief-overview"
            rows={2}
            value={draft.project_overview}
            onChange={(e) => updateField('project_overview', e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="brief-timeline"
                className="text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Timeline &amp; Deadlines
              </label>
              {isToBeConfirmed(draft.timeline) && (
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                  UNRESOLVED
                </span>
              )}
            </div>
            <input
              id="brief-timeline"
              type="text"
              value={draft.timeline}
              onChange={(e) => updateField('timeline', e.target.value)}
              className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 ${
                isToBeConfirmed(draft.timeline)
                  ? 'border-amber-200 bg-amber-50/70 font-medium text-amber-900 focus:border-amber-400 focus:ring-amber-100'
                  : 'border-slate-300 bg-white text-slate-900 focus:border-blue-600 focus:ring-blue-100'
              }`}
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="brief-budget"
                className="text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Budget
              </label>
              {isToBeConfirmed(draft.budget) && (
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                  UNRESOLVED
                </span>
              )}
            </div>
            <input
              id="brief-budget"
              type="text"
              value={draft.budget}
              onChange={(e) => updateField('budget', e.target.value)}
              className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 ${
                isToBeConfirmed(draft.budget)
                  ? 'border-amber-200 bg-amber-50/70 font-medium text-amber-900 focus:border-amber-400 focus:ring-amber-100'
                  : 'border-slate-300 bg-white text-slate-900 focus:border-blue-600 focus:ring-blue-100'
              }`}
            />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <ListSectionEditor
            label="Confirmed Scope"
            items={draft.confirmed_scope}
            onChange={(val) => updateField('confirmed_scope', val)}
          />
          <ListSectionEditor
            label="Features"
            items={draft.features}
            onChange={(val) => updateField('features', val)}
          />
          <ListSectionEditor
            label="Deliverables"
            items={draft.deliverables}
            onChange={(val) => updateField('deliverables', val)}
          />
          <ListSectionEditor
            label="Responsibilities"
            items={draft.responsibilities}
            onChange={(val) => updateField('responsibilities', val)}
          />
          <ListSectionEditor
            label="Technical Constraints"
            items={draft.technical_constraints}
            onChange={(val) => updateField('technical_constraints', val)}
          />
          <ListSectionEditor
            label="Acceptance Criteria"
            items={draft.acceptance_criteria}
            onChange={(val) => updateField('acceptance_criteria', val)}
          />
        </div>
      </div>
    </div>
  );
}
