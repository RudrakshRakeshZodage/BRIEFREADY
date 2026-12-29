import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Database, Loader2, Shield, Sparkles, Trash2 } from 'lucide-react';
import { SAMPLE_REQUESTS } from '../data/sampleRequests';

const MAX_CHARS = 15000;
const MIN_CHARS = 10;

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const PHONE_RE = /(?<!\w)(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4})(?!\w)/g;
const TOKEN_RE = /\b(?:sk-|gsk_|ghp_|xox[baprs]-|AKIA)[A-Za-z0-9_-]{8,}\b/g;

const LOADING_STAGES = [
  'Sanitizing input & applying Privacy Shield...',
  'Extracting structured scope via Groq (openai/gpt-oss-120b)...',
  'Verifying verbatim quote spans & running Conflict Radar...',
  'Persisting verified workspace to SQLite...',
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
    }, 850);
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
    <section
      id="analysis-workspace"
      aria-labelledby="input-heading"
      className="no-print rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="border-b border-slate-200 px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="input-heading" className="text-base font-semibold text-slate-900">
              1. Client Request Input
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Paste a raw email, WhatsApp, or Slack message to extract verified requirements.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-medium text-slate-500">Samples:</span>
            {SAMPLE_REQUESTS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                disabled={isAnalyzing}
                onClick={() => onSelectSample(sample.text)}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-100 disabled:opacity-50"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="p-5">
        <label htmlFor="client-request-input" className="sr-only">
          Informal client project request
        </label>
        <textarea
          ref={inputRef}
          id="client-request-input"
          rows={6}
          value={rawText}
          onChange={(e) => onChangeText(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isAnalyzing}
          placeholder='Example: "Build a modern website for our restaurant. We need a menu and contact page. Launch ASAP."'
          className={`w-full rounded-lg border bg-slate-50/50 p-3.5 font-sans text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 ${
            isOverLimit
              ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-200'
              : 'border-slate-300 focus:border-blue-600 focus:ring-blue-100'
          }`}
        />

        <div className="mt-2.5 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span
              className={`font-mono ${
                isOverLimit
                  ? 'font-semibold text-rose-600'
                  : rawLen > MAX_CHARS * 0.85
                  ? 'text-amber-700'
                  : 'text-slate-500'
              }`}
            >
              {rawLen.toLocaleString()} / {MAX_CHARS.toLocaleString()} chars
            </span>

            {isTooShort && (
              <span className="font-medium text-amber-700">
                Enter at least {MIN_CHARS} characters for analysis.
              </span>
            )}
            {isOverLimit && (
              <span className="font-medium text-rose-600">
                Exceeds the {MAX_CHARS.toLocaleString()}-character safety limit.
              </span>
            )}
            {detectedPii.total > 0 && (
              <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 font-medium text-blue-800">
                <Shield className="h-3 w-3" aria-hidden="true" />
                {detectedPii.total} sensitive item{detectedPii.total === 1 ? '' : 's'} detected
                {redactPii ? ' (will be masked before Groq)' : ' (unmasked)'}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={redactPii}
                onChange={(e) => onToggleRedactPii(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <Shield className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
              <span>Privacy Shield (mask PII before Groq)</span>
            </label>

            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={saveToHistory}
                onChange={(e) => onToggleSave(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <Database className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>Save to SQLite</span>
            </label>
          </div>
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <AlertTriangle
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600"
            aria-hidden="true"
          />
          <span>
            <strong>AI Processing Notice:</strong> Submitted text is sent to the Groq API (
            <code className="font-mono">openai/gpt-oss-120b</code>). Keep{' '}
            <strong>Privacy Shield</strong> enabled to automatically mask emails, phone
            numbers, and API tokens before sending.
          </span>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <p className="font-medium">{error}</p>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClear}
            disabled={isAnalyzing || rawText.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear Input</span>
          </button>

          <div className="flex items-center gap-3">
            {isAnalyzing ? (
              <span className="text-xs font-medium text-blue-700">{LOADING_STAGES[stageIdx]}</span>
            ) : (
              <span className="hidden text-xs text-slate-400 sm:inline">Ctrl/Cmd + Enter</span>
            )}
            <button
              type="button"
              onClick={onSubmit}
              disabled={!canSubmit}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Analyse Project Request</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
