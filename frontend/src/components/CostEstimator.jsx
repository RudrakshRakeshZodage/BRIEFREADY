import { useEffect, useState } from 'react';
import { Calculator, Info } from 'lucide-react';

export default function CostEstimator({ analysisId, deliverablesCount = 0, onEstimateChange }) {
  const storageKey = `briefready_cost_${analysisId || 'draft'}`;

  const [estimate, setEstimate] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return {
      devHours: Math.max(12, deliverablesCount * 8),
      hourlyRate: 50,
      designCost: 400,
      additionalExpenses: 0,
      currency: '$',
    };
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(estimate));
    } catch {
      // ignore
    }
    const devCost = (Number(estimate.devHours) || 0) * (Number(estimate.hourlyRate) || 0);
    const total = devCost + (Number(estimate.designCost) || 0) + (Number(estimate.additionalExpenses) || 0);
    onEstimateChange?.({ ...estimate, devCost, total });
  }, [estimate, storageKey, onEstimateChange]);

  const devCost = (Number(estimate.devHours) || 0) * (Number(estimate.hourlyRate) || 0);
  const totalCost = devCost + (Number(estimate.designCost) || 0) + (Number(estimate.additionalExpenses) || 0);

  return (
    <section className="glass-panel-elevated rounded-2xl overflow-hidden animate-fade-in-up">
      <div className="flex flex-col gap-2 border-b border-[#E6E1D6] dark:border-[#263248] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#AC8E4C]/30 dark:border-[#C5A461]/35 bg-[#FAF6EC] dark:bg-[#1C273D] text-[#AC8E4C] dark:text-[#D1B16A]">
            <Calculator className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
          </span>
          <h3 className="font-serif text-lg font-bold text-[#192231] dark:text-[#F2EFE8]">Project Cost Estimator</h3>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
          <Info className="h-3 w-3" />
          Editable Estimate (Not a guaranteed quote)
        </span>
      </div>

      <div className="p-5 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 grid gap-4 sm:grid-cols-2">
          <div className="glass-card rounded-xl p-4 space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#5e636b] dark:text-[#9CA6B8]">
              Estimated Dev Hours
            </label>
            <input
              type="number"
              min="0"
              value={estimate.devHours}
              onChange={(e) => setEstimate({ ...estimate, devHours: Number(e.target.value) })}
              className="glass-input w-full rounded-lg px-3 py-2 text-sm font-mono"
            />
          </div>

          <div className="glass-card rounded-xl p-4 space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#5e636b] dark:text-[#9CA6B8]">
              Hourly Rate ({estimate.currency})
            </label>
            <input
              type="number"
              min="0"
              value={estimate.hourlyRate}
              onChange={(e) => setEstimate({ ...estimate, hourlyRate: Number(e.target.value) })}
              className="glass-input w-full rounded-lg px-3 py-2 text-sm font-mono"
            />
          </div>

          <div className="glass-card rounded-xl p-4 space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#5e636b] dark:text-[#9CA6B8]">
              Design Cost ({estimate.currency})
            </label>
            <input
              type="number"
              min="0"
              value={estimate.designCost}
              onChange={(e) => setEstimate({ ...estimate, designCost: Number(e.target.value) })}
              className="glass-input w-full rounded-lg px-3 py-2 text-sm font-mono"
            />
          </div>

          <div className="glass-card rounded-xl p-4 space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#5e636b] dark:text-[#9CA6B8]">
              Additional Expenses ({estimate.currency})
            </label>
            <input
              type="number"
              min="0"
              value={estimate.additionalExpenses}
              onChange={(e) => setEstimate({ ...estimate, additionalExpenses: Number(e.target.value) })}
              className="glass-input w-full rounded-lg px-3 py-2 text-sm font-mono"
            />
          </div>
        </div>

        {/* Summary Card */}
        <div className="lg:col-span-5 rounded-xl border border-[#E6E1D6] dark:border-[#29364E] bg-[#FAF9F6] dark:bg-[#192338] p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#5e636b] dark:text-[#9CA6B8]">
              Cost Breakdown
            </h4>
            <div className="flex justify-between text-sm text-[#3f4652] dark:text-[#CBD3E0]">
              <span>Development ({estimate.devHours} hrs × {estimate.currency}{estimate.hourlyRate})</span>
              <span className="font-mono text-[#192231] dark:text-[#F2EFE8]">{estimate.currency}{devCost.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm text-[#3f4652] dark:text-[#CBD3E0]">
              <span>Design</span>
              <span className="font-mono text-[#192231] dark:text-[#F2EFE8]">{estimate.currency}{(Number(estimate.designCost) || 0).toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm text-[#3f4652] dark:text-[#CBD3E0]">
              <span>Additional Expenses</span>
              <span className="font-mono text-[#192231] dark:text-[#F2EFE8]">{estimate.currency}{(Number(estimate.additionalExpenses) || 0).toLocaleString()}</span>
            </div>
          </div>

          <div className="border-t border-[#E6E1D6] dark:border-[#29364E] pt-4 flex items-baseline justify-between">
            <span className="text-sm font-semibold text-[#192231] dark:text-[#F2EFE8]">Total Estimated Cost</span>
            <span className="text-2xl font-extrabold text-[#AC8E4C] dark:text-[#D1B16A] font-mono">
              {estimate.currency}{totalCost.toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
