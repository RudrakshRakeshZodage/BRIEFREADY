import { useEffect, useState } from 'react';
import { GitCompare, Plus, Trash2 } from 'lucide-react';
import EditorialDropdown from './EditorialDropdown';

const DECISION_OPTIONS = [
  { value: 'Needs Discussion', label: 'Needs Discussion' },
  { value: 'Accepted', label: 'Accepted' },
  { value: 'Rejected', label: 'Rejected' },
];

function classifyChange(text, brief) {
  const lower = text.toLowerCase();
  const confirmedPool = [
    ...(brief?.confirmed_scope || []),
    ...(brief?.features || []),
    ...(brief?.deliverables || []),
  ]
    .filter((x) => x && x.toLowerCase() !== 'to be confirmed')
    .map((x) => x.toLowerCase());

  if (confirmedPool.some((item) => item.includes(lower) || lower.includes(item))) {
    return 'Already Included in Scope';
  }
  const words = lower.split(/\s+/).filter((w) => w.length > 3);
  const overlap = words.some((w) => confirmedPool.some((item) => item.includes(w)));
  if (overlap) {
    return 'Requirement Needing Clarification';
  }
  if (lower.includes('maybe') || lower.includes('possibly') || lower.includes('not sure')) {
    return 'Requirement Needing Clarification';
  }
  return 'Potentially Out-of-Scope Request';
}

const STATUS_BADGES = {
  Accepted: 'border-emerald-400/30 bg-emerald-500/15 text-emerald-700',
  Rejected: 'border-rose-400/30 bg-rose-500/15 text-rose-700',
  'Needs Discussion': 'border-amber-400/30 bg-amber-500/15 text-amber-700',
};

export default function ScopeChangeTracker({ analysisId, brief }) {
  const storageKey = `briefready_changes_${analysisId || 'draft'}`;
  const [newRequest, setNewRequest] = useState('');
  const [changes, setChanges] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(changes));
    } catch {
      // ignore
    }
  }, [changes, storageKey]);

  const handleAdd = () => {
    if (!newRequest.trim()) return;
    const comparison = classifyChange(newRequest.trim(), brief);
    setChanges((prev) => [
      {
        id: Date.now().toString(),
        text: newRequest.trim(),
        comparison,
        decision: 'Needs Discussion',
        createdAt: new Date().toLocaleDateString(),
      },
      ...prev,
    ]);
    setNewRequest('');
  };

  const updateDecision = (id, decision) => {
    setChanges((prev) => prev.map((c) => (c.id === id ? { ...c, decision } : c)));
  };

  const removeChange = (id) => {
    setChanges((prev) => prev.filter((c) => c.id !== id));
  };

  return (
    <section className="glass-panel-elevated rounded-2xl overflow-hidden animate-fade-in-up">
      <div className="border-b border-[#E6E1D6] px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#AC8E4C]/30 bg-[#FAF6EC] text-[#AC8E4C]">
            <GitCompare className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
          </span>
          <h3 className="font-serif text-lg font-bold text-[#192231]">Scope Change Tracker</h3>
        </div>
        <p className="mt-0.5 text-xs text-[#5e636b]">
          Compare new client requests against your confirmed brief before agreeing to extra work.
        </p>
      </div>

      <div className="p-5 space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={newRequest}
            onChange={(e) => setNewRequest(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            placeholder="Record a new client request (e.g., 'Add Stripe subscription billing')..."
            className="glass-input flex-1 rounded-xl px-3.5 py-2.5 text-sm"
          />
          <button type="button" onClick={handleAdd} className="btn-primary !py-2.5 !px-4 text-xs shrink-0">
            <Plus className="h-4 w-4" />
            Compare &amp; Log
          </button>
        </div>

        {changes.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#5e636b]">
            No scope changes logged yet.
          </p>
        ) : (
          <div className="space-y-3">
            {changes.map((item) => (
              <div key={item.id} className="glass-card rounded-xl p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#192231]">{item.text}</p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="rounded-full bg-[#EDE7DC]/80 px-2.5 py-0.5 text-[#6e5f45] font-medium">
                      {item.comparison}
                    </span>
                    <span className="text-[#5e636b]">Logged {item.createdAt}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <EditorialDropdown
                    value={item.decision}
                    options={DECISION_OPTIONS}
                    onChange={(val) => updateDecision(item.id, val)}
                    ariaLabel="Scope change decision"
                    align="right"
                    menuMinWidth="min-w-[168px]"
                    buttonClassName={`!font-semibold ${
                      STATUS_BADGES[item.decision] || STATUS_BADGES['Needs Discussion']
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => removeChange(item.id)}
                    className="rounded-lg p-1.5 text-[#5e636b] hover:bg-rose-500/15 hover:text-rose-700"
                    aria-label="Remove scope change"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
