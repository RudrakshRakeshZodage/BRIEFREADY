import { useEffect, useState } from 'react';
import { CalendarRange, Info } from 'lucide-react';

const DEFAULT_STAGES = [
  { id: 'req', name: 'Requirement Finalisation', days: 2, color: 'bg-cyan-500' },
  { id: 'plan', name: 'Research & Planning', days: 2, color: 'bg-blue-500' },
  { id: 'design', name: 'Design', days: 4, color: 'bg-indigo-500' },
  { id: 'dev', name: 'Development', days: 7, color: 'bg-violet-500' },
  { id: 'test', name: 'Testing & QA', days: 3, color: 'bg-emerald-500' },
  { id: 'review', name: 'Client Review', days: 2, color: 'bg-amber-500' },
  { id: 'delivery', name: 'Final Delivery', days: 1, color: 'bg-teal-400' },
];

export default function TimelinePlanner({ analysisId, confirmedTimeline, onTimelineChange }) {
  const storageKey = `briefready_timeline_${analysisId || 'draft'}`;
  const hasUserDeadline = confirmedTimeline && confirmedTimeline.trim().toLowerCase() !== 'to be confirmed';

  const [stages, setStages] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return DEFAULT_STAGES;
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(stages));
    } catch {
      // ignore
    }
    const totalDays = stages.reduce((sum, s) => sum + (Number(s.days) || 0), 0);
    onTimelineChange?.({ stages, totalDays });
  }, [stages, storageKey, onTimelineChange]);

  const totalDays = stages.reduce((sum, s) => sum + (Number(s.days) || 0), 0);

  let cumulative = 0;
  const ganttRows = stages.map((stage) => {
    const start = cumulative;
    const dur = Math.max(0, Number(stage.days) || 0);
    cumulative += dur;
    return { ...stage, start, dur };
  });

  const updateDays = (id, days) => {
    setStages((prev) =>
      prev.map((s) => (s.id === id ? { ...s, days: Math.max(0, Number(days) || 0) } : s))
    );
  };

  return (
    <section className="glass-panel-elevated rounded-2xl overflow-hidden animate-fade-in-up">
      <div className="flex flex-col gap-2 border-b border-[#E6E1D6] dark:border-[#263248] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#AC8E4C]/30 dark:border-[#C5A461]/35 bg-[#FAF6EC] dark:bg-[#1C273D] text-[#AC8E4C] dark:text-[#D1B16A]">
            <CalendarRange className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
          </span>
          <h3 className="font-serif text-lg font-bold text-[#192231] dark:text-[#F2EFE8]">Project Timeline Planner</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasUserDeadline ? (
            <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
              Client Deadline: {confirmedTimeline}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
              <Info className="h-3 w-3" />
              Suggested Plan (No client deadline confirmed)
            </span>
          )}
          <span className="rounded-full bg-[#EDE7DC]/80 dark:bg-[#1E2940] px-2.5 py-0.5 text-[11px] font-mono text-[#192231] dark:text-[#F2EFE8]">
            Total: {totalDays} days
          </span>
        </div>
      </div>

      <div className="p-5 space-y-3">
        {ganttRows.map((row) => {
          const leftPct = totalDays > 0 ? (row.start / totalDays) * 100 : 0;
          const widthPct = totalDays > 0 ? Math.max(4, (row.dur / totalDays) * 100) : 0;
          return (
            <div key={row.id} className="glass-card rounded-xl p-3 grid items-center gap-3 sm:grid-cols-12">
              <div className="sm:col-span-4 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#192231] dark:text-[#F2EFE8]">{row.name}</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="0"
                    value={row.days}
                    onChange={(e) => updateDays(row.id, e.target.value)}
                    className="glass-input w-14 rounded-md px-2 py-1 text-xs text-center font-mono"
                    aria-label={`${row.name} duration in days`}
                  />
                  <span className="text-[11px] text-[#5e636b] dark:text-[#9CA6B8]">d</span>
                </div>
              </div>

              <div className="sm:col-span-8">
                <div className="h-5 w-full rounded-lg bg-[#F3EFE8]/90 dark:bg-[#101726] border border-[#E6E1D6] dark:border-[#29364E] relative overflow-hidden">
                  <div
                    className={`h-full rounded-md ${row.color} opacity-85 transition-all duration-300`}
                    style={{ marginLeft: `${leftPct}%`, width: `${widthPct}%` }}
                    title={`${row.name}: ${row.dur} days`}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
