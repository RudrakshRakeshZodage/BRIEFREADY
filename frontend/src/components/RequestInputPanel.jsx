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
    <div
      id="workspace-intake"
      className="no-print glass-panel-elevated rounded-2xl p-6 sm:p-7"
    >
      {/* Card Eyebrow & Serif Title */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#AC8E4C] dark:text-[#D1B16A]">
            Start Scoping
          </p>
          <h2 className="mt-1 font-serif text-xl font-bold text-[#192231] dark:text-[#F2EFE8] sm:text-2xl">
            Analyse your project request
          </h2>
          <p className="mt-1 text-xs text-[#575B63] dark:text-[#A4AEBF]">
            Paste an email, Slack, or WhatsApp message and get a verified brief in seconds.
          </p>
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#AC8E4C]/30 dark:border-[#C5A461]/35 bg-[#FAF6EC] dark:bg-[#1C273D] text-[#AC8E4C] dark:text-[#D1B16A]">
          <Sparkles className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
        </div>
      </div>

      {/* Quick Sample Chips */}
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-medium text-[#787C85] dark:text-[#8E98AC] mr-1">Samples:</span>
        {SAMPLE_REQUESTS.map((sample) => (
          <button
            key={sample.id}
            type="button"
            disabled={isAnalyzing}
            onClick={() => onSelectSample(sample.text)}
            className="rounded-lg border border-[#E6E1D6] dark:border-[#2A374E] bg-[#FAF9F6] dark:bg-[#192338] px-2.5 py-1 text-[11px] font-medium text-[#4A505C] dark:text-[#CBD3E0] hover:border-[#AC8E4C] dark:hover:border-[#C5A461] hover:text-[#192231] dark:hover:text-[#F2EFE8] disabled:opacity-50 transition-colors"
          >
            {sample.label}
          </button>
        ))}
      </div>

      {/* Soft Filled Textarea */}
      <div className="mt-3.5">
        <textarea
          ref={inputRef}
          id="client-request-input"
          value={rawText}
          onChange={(e) => onChangeText(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isAnalyzing}
          rows={5}
          placeholder="Paste client message here (e.g., 'Build a modern website for our restaurant. We need a menu and contact page. Launch ASAP.')"
          className="glass-input w-full rounded-xl p-3.5 text-sm leading-relaxed resize-y min-h-[132px] evidence-scroll disabled:opacity-60"
          aria-label="Client project request text"
        />

        <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#787C85] dark:text-[#9CA6B8]">
          <div className="flex items-center gap-2.5">
            <span
              className={`font-mono ${
                isOverLimit
                  ? 'text-rose-600 dark:text-rose-400 font-semibold'
                  : isTooShort
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-[#787C85] dark:text-[#9CA6B8]'
              }`}
            >
              {rawLen.toLocaleString()} / {MAX_CHARS.toLocaleString()} chars
            </span>
            {isTooShort && <span className="text-amber-700 dark:text-amber-300">Min {MIN_CHARS} chars</span>}
            {isOverLimit && <span className="text-rose-600 dark:text-rose-400">Exceeds limit</span>}
          </div>

          {rawText.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              disabled={isAnalyzing}
              className="inline-flex items-center gap-1 text-[#787C85] dark:text-[#9CA6B8] hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
            >
              <Trash2 className="h-3 w-3" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {detectedPii.total > 0 && redactPii && (
        <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-[#AC8E4C]/35 bg-[#FAF6EC] dark:bg-[#1C273D] px-3 py-2 text-xs text-[#6B572B] dark:text-[#E6D2A2]">
          <Shield className="h-3.5 w-3.5 shrink-0 text-[#AC8E4C] dark:text-[#D1B16A]" />
          <span>
            Privacy Shield: {detectedPii.total} sensitive item{detectedPii.total > 1 ? 's' : ''}{' '}
            will be masked before sending to Groq.
          </span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/10 px-3 py-2.5 text-xs text-rose-800 dark:text-rose-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {isAnalyzing && (
        <div className="mt-3 flex items-center gap-2.5 rounded-lg border border-[#E6E1D6] dark:border-[#2A374E] bg-[#FAF9F6] dark:bg-[#192338] px-3 py-2.5 text-xs text-[#192231] dark:text-[#F2EFE8]">
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#AC8E4C] dark:text-[#D1B16A]" />
          <span className="font-medium">{LOADING_STAGES[stageIdx]}</span>
        </div>
      )}

      {/* Gold Full-Width Primary CTA */}
      <button
        type="button"
        onClick={onSubmit}
        disabled={!canSubmit}
        className="btn-gold mt-4 w-full"
      >
        {isAnalyzing ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Analysing Request...</span>
          </>
        ) : (
          <>
            <Sparkles className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
            <span>Analyse Project Request</span>
          </>
        )}
      </button>

      {/* Subtle Toggles + Privacy Note */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#787C85] dark:text-[#9CA6B8]">
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={saveToHistory}
              onChange={(e) => onToggleSave(e.target.checked)}
              disabled={isAnalyzing}
              className="h-3.5 w-3.5 rounded border-[#D4CEC2] dark:border-[#32415C] bg-white dark:bg-[#192338] text-[#AC8E4C] dark:text-[#C2A15B] focus:ring-[#AC8E4C]/30"
            />
            <Bookmark className="h-3 w-3 text-[#AC8E4C] dark:text-[#D1B16A]" aria-hidden="true" />
            <span>Save to SQLite</span>
          </label>

          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={redactPii}
              onChange={(e) => onToggleRedactPii(e.target.checked)}
              disabled={isAnalyzing}
              className="h-3.5 w-3.5 rounded border-[#D4CEC2] dark:border-[#32415C] bg-white dark:bg-[#192338] text-[#AC8E4C] dark:text-[#C2A15B] focus:ring-[#AC8E4C]/30"
            />
            <Shield className="h-3 w-3 text-[#787C85] dark:text-[#9CA6B8]" />
            <span>Mask PII</span>
          </label>
        </div>
        <span>Processed via Groq API</span>
      </div>
    </div>
  );
}
