import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Bookmark, Loader2, Shield, Sparkles, Trash2 } from 'lucide-react';
import { SAMPLE_REQUESTS } from '../data/sampleRequests';

const MAX_CHARS = 15000;
const MIN_CHARS = 10;

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const PHONE_RE = /(?<!\w)(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4})(?!\w)/g;
const TOKEN_RE = /\b(?:sk-|gsk_|ghp_|xox[baprs]-|AKIA)[A-Za-z0-9_-]{8,}\b/g;

const LOADING_STAGES = [
  'Reading your client request...',
  'Extracting confirmed & unclear requirements...',
  'Verifying supporting quotes against original text...',
  'Drafting project brief & clarification questions...',
];

export default function RequestInputPanel({
  inputRef,
  rawText,
  onChangeText,
  saveToHistory,
  onToggleSave,
  redactPii,
  onToggleRedactPii,
  onSelectSample,
  onClear,
  onSubmit,
  isAnalyzing,
  error,
}) {
  const [stageIdx, setStageIdx] = useState(0);

  useEffect(() => {
    if (!isAnalyzing) {
      setStageIdx(0);
      return undefined;
    }
    const timer = setInterval(() => {
      setStageIdx((prev) => (prev < LOADING_STAGES.length - 1 ? prev + 1 : prev));
    }, 900);
    return () => clearInterval(timer);
  }, [isAnalyzing]);

  const detectedPii = useMemo(() => {
    const emails = rawText.match(EMAIL_RE)?.length || 0;
    const phones = rawText.match(PHONE_RE)?.length || 0;
    const tokens = rawText.match(TOKEN_RE)?.length || 0;
    return { emails, phones, tokens, total: emails + phones + tokens };
  }, [rawText]);

  const trimmedLen = rawText.trim().length;
  const rawLen = rawText.length;
  const isOverLimit = trimmedLen > MAX_CHARS;
  const isTooShort = trimmedLen > 0 && trimmedLen < MIN_CHARS;
  const canSubmit = !isAnalyzing && trimmedLen >= MIN_CHARS && !isOverLimit;

  const handleKeyDown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canSubmit) {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <section className="no-print glass-panel-elevated rounded-2xl p-5 sm:p-7 relative overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/50 to-transparent" />

      {/* Header + Example Prompts */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-4">
        <div>
          <h2 className="text-lg font-bold text-[#252B37] tracking-tight">
            Client Project Request
          </h2>
          <p className="text-xs sm:text-sm text-[#5e636b] mt-0.5">
            Paste an email, Slack thread, or chat message to extract confirmed scope and missing details.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[#5e636b]">
            Examples:
          </span>
          {SAMPLE_REQUESTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={isAnalyzing}
              onClick={() => onSelectSample(sample.text)}
              className="rounded-lg border border-[#BEAF92]/45 bg-[#EDE7DC]/70 px-2.5 py-1.5 text-xs font-medium text-[#3f4652] hover:border-cyan-400/40 hover:bg-cyan-500/10 hover:text-[#6e5f45] disabled:opacity-50 transition-all"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </div>

      {/* Textarea */}
      <div className="relative">
        <textarea
          ref={inputRef}
          value={rawText}
          onChange={(e) => onChangeText(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isAnalyzing}
          rows={6}
          placeholder="Paste your client's project request here... (e.g., 'Hey, we need a modern website for our cafe with a menu and booking form. Launch ASAP.')"
          className="glass-input w-full rounded-xl p-4 text-sm leading-relaxed resize-y min-h-[150px] evidence-scroll disabled:opacity-60"
          aria-label="Client project request text"
        />

        {/* Character count */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3">
            <span
              className={`font-mono ${
                isOverLimit
                  ? 'text-rose-400 font-semibold'
                  : isTooShort
                  ? 'text-amber-400'
                  : 'text-[#5e636b]'
              }`}
            >
              {rawLen.toLocaleString()} / {MAX_CHARS.toLocaleString()} chars
            </span>
            {isTooShort && (
              <span className="text-amber-700">Enter at least {MIN_CHARS} characters</span>
            )}
            {isOverLimit && (
              <span className="text-rose-700">Exceeds maximum length</span>
            )}
          </div>

          <span className="hidden sm:inline text-[#5e636b]">
            Press <kbd className="rounded bg-[#EDE7DC]/80 px-1.5 py-0.5 text-[11px] text-[#3f4652]">Ctrl</kbd> +{' '}
            <kbd className="rounded bg-[#EDE7DC]/80 px-1.5 py-0.5 text-[11px] text-[#3f4652]">Enter</kbd> to analyse
          </span>
        </div>
      </div>

      {/* PII Warning if detected */}
      {detectedPii.total > 0 && redactPii && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-cyan-500/25 bg-cyan-500/10 px-3.5 py-2 text-xs text-[#6e5f45]">
          <Shield className="h-4 w-4 shrink-0 text-cyan-400" />
          <span>
            Privacy protection active: {detectedPii.total} sensitive item{detectedPii.total > 1 ? 's' : ''} (email, phone, or key) will be masked before analysis.
          </span>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-800"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading Progress */}
      {isAnalyzing && (
        <div className="mt-4 flex items-center gap-3 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-3 text-sm text-blue-200 animate-fade-in-up">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-cyan-400" />
          <span className="font-medium">{LOADING_STAGES[stageIdx]}</span>
        </div>
      )}

      {/* Footer Controls */}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-[#BEAF92]/45 pt-4">
        <div className="flex flex-wrap items-center gap-4 text-xs text-[#3f4652]">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={saveToHistory}
              onChange={(e) => onToggleSave(e.target.checked)}
              disabled={isAnalyzing}
              className="h-4 w-4 rounded border-[#BEAF92]/45 bg-slate-900 text-cyan-500 focus:ring-cyan-500/30"
            />
            <Bookmark className="h-3.5 w-3.5 text-[#5e636b]" />
            <span>Save to Project History</span>
          </label>

          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={redactPii}
              onChange={(e) => onToggleRedactPii(e.target.checked)}
              disabled={isAnalyzing}
              className="h-4 w-4 rounded border-[#BEAF92]/45 bg-slate-900 text-cyan-500 focus:ring-cyan-500/30"
            />
            <Shield className="h-3.5 w-3.5 text-[#5e636b]" />
            <span>Mask sensitive info</span>
          </label>
        </div>

        <div className="flex items-center gap-2.5">
          {rawText.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              disabled={isAnalyzing}
              className="btn-secondary !py-2 !px-3.5 text-xs"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onSubmit}
            disabled={!canSubmit}
            className="btn-primary px-5 py-2.5 text-sm"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analysing...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Analyse Request
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
