import { useEffect, useState } from 'react';
import { GitCompare, Plus, Trash2 } from 'lucide-react';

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
  Accepted: 'border-emerald-400/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  Rejected: 'border-rose-400/30 bg-rose-500/15 text-rose-700 dark:text-rose-300',
  'Needs Discussion': 'border-amber-400/30 bg-amber-500/15 text-amber-700 dark:text-amber-300',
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
      <div className="border-b border-[#E6E1D6] dark:border-[#263248] px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#AC8E4C]/30 dark:border-[#C5A461]/35 bg-[#FAF6EC] dark:bg-[#1C273D] text-[#AC8E4C] dark:text-[#D1B16A]">
            <GitCompare className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
          </span>
          <h3 className="font-serif text-lg font-bold text-[#192231] dark:text-[#F2EFE8]">Scope Change Tracker</h3>
        </div>
        <p className="mt-0.5 text-xs text-[#5e636b] dark:text-[#9CA6B8]">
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
          <p className="py-8 text-center text-sm text-[#5e636b] dark:text-[#9CA6B8]">
            No scope changes logged yet.
          </p>
        ) : (
          <div className="space-y-3">
            {changes.map((item) => (
              <div key={item.id} className="glass-card rounded-xl p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#192231] dark:text-[#F2EFE8]">{item.text}</p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="rounded-full bg-[#EDE7DC]/80 dark:bg-[#1E2940] px-2.5 py-0.5 text-[#6e5f45] dark:text-[#D1B16A] font-medium">
                      {item.comparison}
                    </span>
                    <span className="text-[#5e636b] dark:text-[#9CA6B8]">Logged {item.createdAt}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={item.decision}
                    onChange={(e) => updateDecision(item.id, e.target.value)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                      STATUS_BADGES[item.decision] || STATUS_BADGES['Needs Discussion']
                    }`}
                  >
                    <option value="Needs Discussion" className="dark:bg-[#121A2A]">Needs Discussion</option>
                    <option value="Accepted" className="dark:bg-[#121A2A]">Accepted</option>
                    <option value="Rejected" className="dark:bg-[#121A2A]">Rejected</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => removeChange(item.id)}
                    className="rounded-lg p-1.5 text-[#5e636b] dark:text-[#9CA6B8] hover:bg-rose-500/15 hover:text-rose-700 dark:hover:text-rose-300"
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
