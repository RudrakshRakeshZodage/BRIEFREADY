import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckSquare, FileText, HelpCircle, LayoutList } from 'lucide-react';
import {
  analyzeRequest,
  checkHealth,
  deleteAnalysis,
  getAnalysis,
  listAnalyses,
  submitFollowUp,
  updateBrief,
  updateDeliverable,
  updateQuestion,
  updateRequirement,
} from './api/client';
import ClarificationQuestions from './components/ClarificationQuestions';
import DeliverablesChecklist from './components/DeliverablesChecklist';
import FollowUpReplyPanel from './components/FollowUpReplyPanel';
import LandingHero from './components/LandingHero';
import Navbar from './components/Navbar';
import ProjectBriefEditor from './components/ProjectBriefEditor';
import RequestInputPanel from './components/RequestInputPanel';
import SavedSessionsPanel from './components/SavedSessionsPanel';
import ScopeRiskRadar from './components/ScopeRiskRadar';
import SplitEvidenceWorkspace from './components/SplitEvidenceWorkspace';
import { SAMPLE_REQUESTS } from './data/sampleRequests';

export default function App() {
  const inputRef = useRef(null);
  const resultsRef = useRef(null);

  const [health, setHealth] = useState(null);
  const [rawText, setRawText] = useState('');
  const [saveToHistory, setSaveToHistory] = useState(true);
  const [redactPii, setRedactPii] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSubmittingFollowUp, setIsSubmittingFollowUp] = useState(false);
  const [error, setError] = useState('');
  const [followUpError, setFollowUpError] = useState('');

  const [analysis, setAnalysis] = useState(null);
  const [activeReqId, setActiveReqId] = useState(null);
  const [outputTab, setOutputTab] = useState('brief');

  const [savedSessions, setSavedSessions] = useState([]);
  const [isSavedDrawerOpen, setIsSavedDrawerOpen] = useState(false);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);

  const refreshSavedSessions = useCallback(async () => {
    setIsLoadingSessions(true);
    try {
      const items = await listAnalyses();
      setSavedSessions(items);
    } catch {
      // Ignore silent background load errors
    } finally {
      setIsLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    checkHealth()
      .then((res) => setHealth(res))
      .catch(() => setHealth({ status: 'offline', database_connected: false, groq_configured: false }));
    refreshSavedSessions();
  }, [refreshSavedSessions]);

  const scrollToWorkspace = () => {
    inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => inputRef.current?.focus(), 250);
  };

  const handleLoadRestaurantSample = () => {
    setRawText(SAMPLE_REQUESTS[0].text);
    setError('');
    scrollToWorkspace();
  };

  const runAnalysisCall = async (bypassCache = false) => {
    setIsAnalyzing(true);
    setError('');
    setFollowUpError('');
    try {
      const result = await analyzeRequest(rawText, {
        saveToHistory,
        redactPii,
        bypassCache,
      });
      setAnalysis(result);
      setActiveReqId(result.requirements[0]?.id || null);
      if (saveToHistory) {
        refreshSavedSessions();
      }
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    } catch (err) {
      setError(err?.message || 'Failed to analyse project request.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFollowUp = async (replyText) => {
    if (!analysis) return false;
    setIsSubmittingFollowUp(true);
    setFollowUpError('');
    try {
      const updated = await submitFollowUp(analysis.id, replyText, redactPii);
      setAnalysis(updated);
      setActiveReqId(updated.requirements[updated.requirements.length - 1]?.id || null);
      refreshSavedSessions();
      return true;
    } catch (err) {
      setFollowUpError(err?.message || 'Could not process follow-up reply.');
      return false;
    } finally {
      setIsSubmittingFollowUp(false);
    }
  };

  const handleSelectSession = async (analysisId) => {
    try {
      const loaded = await getAnalysis(analysisId);
      setAnalysis(loaded);
      setRawText(loaded.raw_text.split('\n\n--- Client Follow-Up')[0]);
      setActiveReqId(loaded.requirements[0]?.id || null);
      setError('');
      setFollowUpError('');
      setIsSavedDrawerOpen(false);
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    } catch (err) {
      setError(err?.message || 'Could not load saved scoping session.');
    }
  };

  const handleDeleteSession = async (analysisId) => {
    try {
      await deleteAnalysis(analysisId);
      setSavedSessions((prev) => prev.filter((item) => item.id !== analysisId));
      if (analysis?.id === analysisId) {
        setAnalysis((prev) =>
          prev ? { ...prev, meta: { ...prev.meta, saved_to_db: false } } : null
        );
      }
    } catch (err) {
      setError(err?.message || 'Could not delete saved session.');
    }
  };

  const handleUpdateRequirement = async (reqId, payload) => {
    if (!analysis) return;
    if (!analysis.meta.saved_to_db) {
      setAnalysis((prev) => {
        if (!prev) return prev;
        const nextReqs = prev.requirements.map((r) =>
          r.id === reqId
            ? {
                ...r,
                classification: payload.classification ?? r.classification,
                human_reviewed: payload.human_reviewed ?? true,
                review_note: payload.review_note ?? r.review_note,
                needs_review: false,
              }
            : r
        );
        return { ...prev, requirements: nextReqs };
      });
      return;
    }

    const res = await updateRequirement(analysis.id, reqId, payload);
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        requirements: prev.requirements.map((r) => (r.id === reqId ? res.requirement : r)),
        verification_summary: res.verification_summary,
      };
    });
    refreshSavedSessions();
  };

  const handleConfirmToBrief = async (req) => {
    if (!analysis) return;
    if (req.classification !== 'CONFIRMED') {
      await handleUpdateRequirement(req.id, {
        classification: 'CONFIRMED',
        human_reviewed: true,
        review_note: req.review_note || 'Confirmed by user and pushed to brief',
      });
    }

    const b = analysis.brief;
    const addUnique = (arr, item) => {
      const cleaned = arr.filter((x) => x.trim().toLowerCase() !== 'to be confirmed');
      if (!cleaned.some((x) => x.toLowerCase() === item.toLowerCase())) {
        cleaned.push(item);
      }
      return cleaned.length ? cleaned : ['To be confirmed'];
    };

    const nextBrief = { ...b };
    if (req.category === 'timeline') {
      nextBrief.timeline = req.evidence_quote || req.title;
    } else if (req.category === 'budget') {
      nextBrief.budget = req.evidence_quote || req.title;
    } else if (req.category === 'responsibility') {
      nextBrief.responsibilities = addUnique(b.responsibilities, req.title);
    } else if (req.category === 'technical_constraint') {
      nextBrief.technical_constraints = addUnique(b.technical_constraints, req.title);
    } else if (req.category === 'acceptance_criteria') {
      nextBrief.acceptance_criteria = addUnique(b.acceptance_criteria, req.title);
    } else if (req.category === 'feature') {
      nextBrief.features = addUnique(b.features, req.title);
    } else {
      nextBrief.confirmed_scope = addUnique(b.confirmed_scope, req.title);
    }

    await handleSaveBrief(nextBrief);
  };

  const handleSaveBrief = async (briefPayload) => {
    if (!analysis) return;
    if (!analysis.meta.saved_to_db) {
      setAnalysis((prev) => (prev ? { ...prev, brief: briefPayload } : prev));
      return;
    }
    const updated = await updateBrief(analysis.id, briefPayload);
    setAnalysis((prev) => (prev ? { ...prev, brief: updated } : prev));
    refreshSavedSessions();
  };

  const handleToggleDeliverable = async (deliverableId, completed) => {
    if (!analysis) return;
    if (!analysis.meta.saved_to_db) {
      setAnalysis((prev) =>
        prev
          ? {
              ...prev,
              deliverables: prev.deliverables.map((d) =>
                d.id === deliverableId ? { ...d, completed } : d
              ),
            }
          : prev
      );
      return;
    }
    const updated = await updateDeliverable(analysis.id, deliverableId, { completed });
    setAnalysis((prev) =>
      prev
        ? {
            ...prev,
            deliverables: prev.deliverables.map((d) =>
              d.id === deliverableId ? updated : d
            ),
          }
        : prev
    );
  };

  const handleSaveDeliverableNotes = async (deliverableId, notes) => {
    if (!analysis) return;
    if (!analysis.meta.saved_to_db) {
      setAnalysis((prev) =>
        prev
          ? {
              ...prev,
              deliverables: prev.deliverables.map((d) =>
                d.id === deliverableId ? { ...d, notes } : d
              ),
            }
          : prev
      );
      return;
    }
    const updated = await updateDeliverable(analysis.id, deliverableId, { notes });
    setAnalysis((prev) =>
      prev
        ? {
            ...prev,
            deliverables: prev.deliverables.map((d) =>
              d.id === deliverableId ? updated : d
            ),
          }
        : prev
    );
  };

  const handleToggleQuestion = async (questionId, resolved) => {
    if (!analysis) return;
    if (!analysis.meta.saved_to_db) {
      setAnalysis((prev) =>
        prev
          ? {
              ...prev,
              clarification_questions: prev.clarification_questions.map((q) =>
                q.id === questionId ? { ...q, resolved } : q
              ),
            }
          : prev
      );
      return;
    }
    const updated = await updateQuestion(analysis.id, questionId, resolved);
    setAnalysis((prev) =>
      prev
        ? {
            ...prev,
            clarification_questions: prev.clarification_questions.map((q) =>
              q.id === questionId ? updated : q
            ),
          }
        : prev
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar
        health={health}
        savedCount={savedSessions.length}
        onOpenSaved={() => {
          refreshSavedSessions();
          setIsSavedDrawerOpen(true);
        }}
        onJumpToWorkspace={scrollToWorkspace}
      />

      <LandingHero
        onStartAnalysis={scrollToWorkspace}
        onLoadRestaurantSample={handleLoadRestaurantSample}
      />

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <RequestInputPanel
          inputRef={inputRef}
          rawText={rawText}
          onChangeText={(val) => {
            setRawText(val);
            if (error) setError('');
          }}
          saveToHistory={saveToHistory}
          onToggleSave={setSaveToHistory}
          redactPii={redactPii}
          onToggleRedactPii={setRedactPii}
          onSelectSample={(sampleText) => {
            setRawText(sampleText);
            setError('');
          }}
          onClear={() => {
            setRawText('');
            setError('');
          }}
          onSubmit={() => runAnalysisCall(false)}
          isAnalyzing={isAnalyzing}
          error={error}
        />

        {analysis && (
          <div ref={resultsRef} className="space-y-6">
            <ScopeRiskRadar riskAlerts={analysis.risk_alerts} />

            <SplitEvidenceWorkspace
              analysis={analysis}
              activeReqId={activeReqId}
              onSelectRequirement={setActiveReqId}
              onUpdateRequirement={handleUpdateRequirement}
              onConfirmToBrief={handleConfirmToBrief}
              onRerunFresh={() => runAnalysisCall(true)}
              isRerunning={isAnalyzing}
            />

            <FollowUpReplyPanel
              analysis={analysis}
              redactPii={redactPii}
              isSubmitting={isSubmittingFollowUp}
              error={followUpError}
              onSubmitFollowUp={handleFollowUp}
            />

            <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Scoping output views">
                <button
                  type="button"
                  role="tab"
                  aria-selected={outputTab === 'brief'}
                  onClick={() => setOutputTab('brief')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    outputTab === 'brief'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Editable Project Brief</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={outputTab === 'checklist'}
                  onClick={() => setOutputTab('checklist')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    outputTab === 'checklist'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Deliverables Checklist</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      outputTab === 'checklist'
                        ? 'bg-slate-700 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {analysis.deliverables.length}
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={outputTab === 'questions'}
                  onClick={() => setOutputTab('questions')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    outputTab === 'questions'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Client Questions</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      outputTab === 'questions'
                        ? 'bg-slate-700 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {analysis.clarification_questions.length}
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setOutputTab(outputTab === 'all' ? 'brief' : 'all')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  outputTab === 'all'
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{outputTab === 'all' ? 'Showing All Outputs' : 'Show All Together'}</span>
              </button>
            </div>

            {(outputTab === 'brief' || outputTab === 'all') && (
              <ProjectBriefEditor
                analysisId={analysis.id}
                title={analysis.title}
                brief={analysis.brief}
                savedToDb={analysis.meta.saved_to_db}
                onSaveBrief={handleSaveBrief}
              />
            )}

            {(outputTab === 'checklist' || outputTab === 'all') && (
              <DeliverablesChecklist
                title={analysis.title}
                deliverables={analysis.deliverables}
                onToggleDeliverable={handleToggleDeliverable}
                onSaveNotes={handleSaveDeliverableNotes}
              />
            )}

            {(outputTab === 'questions' || outputTab === 'all') && (
              <ClarificationQuestions
                title={analysis.title}
                brief={analysis.brief}
                questions={analysis.clarification_questions}
                onToggleResolved={handleToggleQuestion}
              />
            )}
          </div>
        )}
      </main>

      <footer className="no-print border-t border-slate-200 bg-white py-6">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            <strong>BriefReady</strong> — Evidence-Backed AI Project Scoping Assistant
          </p>
          <p>
            AI requests are processed via Groq API; verified briefs &amp; revisions are stored in SQLite.
          </p>
        </div>
      </footer>

      <SavedSessionsPanel
        isOpen={isSavedDrawerOpen}
        sessions={savedSessions}
        activeId={analysis?.id}
        isLoading={isLoadingSessions}
        onClose={() => setIsSavedDrawerOpen(false)}
        onSelectSession={handleSelectSession}
        onDeleteSession={handleDeleteSession}
      />
    </div>
  );
}
