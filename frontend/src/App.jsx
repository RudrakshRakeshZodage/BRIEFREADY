import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Calculator,
  CalendarRange,
  CheckSquare,
  FileCheck,
  FileText,
  GitCompare,
  HelpCircle,
  LayoutList,
} from 'lucide-react';
import {
  analyzeRequest,
  checkHealth,
  createDeliverable,
  deleteAnalysis,
  deleteDeliverable,
  getAnalysis,
  listAnalyses,
  submitFollowUp,
  updateBrief,
  updateDeliverable,
  updateQuestion,
  updateRequirement,
} from './api/client';
import ClarificationQuestions from './components/ClarificationQuestions';
import CostEstimator from './components/CostEstimator';
import DeliverablesChecklist from './components/DeliverablesChecklist';
import FollowUpReplyPanel from './components/FollowUpReplyPanel';
import FreelancerDashboard from './components/FreelancerDashboard';
import LandingHero from './components/LandingHero';
import Navbar from './components/Navbar';
import ProjectBriefEditor from './components/ProjectBriefEditor';
import ProposalGenerator from './components/ProposalGenerator';
import RequestInputPanel from './components/RequestInputPanel';
import SavedSessionsPanel from './components/SavedSessionsPanel';
import ScopeChangeTracker from './components/ScopeChangeTracker';
import ScopeRiskRadar from './components/ScopeRiskRadar';
import SplitEvidenceWorkspace from './components/SplitEvidenceWorkspace';
import TimelinePlanner from './components/TimelinePlanner';
import { loginBgImg } from './assets';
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
  const [costEstimate, setCostEstimate] = useState(null);
  const [timelineData, setTimelineData] = useState(null);

  const [savedSessions, setSavedSessions] = useState([]);
  const [isSavedDrawerOpen, setIsSavedDrawerOpen] = useState(false);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);
  const [theme, setTheme] = useState(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    }
    return 'light';
  });

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', next === 'dark');
      }
      try {
        localStorage.setItem('briefready_theme', next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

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
    let cancelled = false;
    let attempt = 0;

    const pingHealth = async () => {
      try {
        const res = await checkHealth();
        if (!cancelled) {
          setHealth(res);
          refreshSavedSessions();
        }
      } catch {
        if (cancelled) return;
        attempt += 1;
        if (attempt <= 3) {
          setHealth({ status: 'waking', database_connected: false, groq_configured: false });
          setTimeout(pingHealth, 4000);
        } else {
          setHealth({ status: 'offline', database_connected: false, groq_configured: false });
        }
      }
    };

    pingHealth();
    return () => {
      cancelled = true;
    };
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

  const handleAddDeliverable = async (title) => {
    if (!analysis) return;
    if (!analysis.meta.saved_to_db) {
      const localItem = {
        id: `del_${Date.now()}`,
        sort_order: analysis.deliverables.length,
        title: title.trim(),
        evidence_quote: '',
        quote_verified: false,
        completed: false,
        notes: '',
      };
      setAnalysis((prev) =>
        prev ? { ...prev, deliverables: [...prev.deliverables, localItem] } : prev
      );
      return;
    }
    const created = await createDeliverable(analysis.id, title.trim());
    setAnalysis((prev) =>
      prev ? { ...prev, deliverables: [...prev.deliverables, created] } : prev
    );
  };

  const handleEditDeliverableTitle = async (deliverableId, title) => {
    if (!analysis) return;
    if (!analysis.meta.saved_to_db) {
      setAnalysis((prev) =>
        prev
          ? {
              ...prev,
              deliverables: prev.deliverables.map((d) =>
                d.id === deliverableId ? { ...d, title: title.trim() } : d
              ),
            }
          : prev
      );
      return;
    }
    const updated = await updateDeliverable(analysis.id, deliverableId, { title: title.trim() });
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

  const handleDeleteDeliverable = async (deliverableId) => {
    if (!analysis) return;
    if (!analysis.meta.saved_to_db) {
      setAnalysis((prev) =>
        prev
          ? {
              ...prev,
              deliverables: prev.deliverables.filter((d) => d.id !== deliverableId),
            }
          : prev
      );
      return;
    }
    await deleteDeliverable(analysis.id, deliverableId);
    setAnalysis((prev) =>
      prev
        ? {
            ...prev,
            deliverables: prev.deliverables.filter((d) => d.id !== deliverableId),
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
    <div className="min-h-screen bg-[#F6F4EF] dark:bg-[#0B111C] text-[#192231] dark:text-[#F2EFE8] relative transition-colors duration-200">
      {/* Subtle geometric pattern watermark adapting to Day and Night modes */}
      <div
        className="no-print pointer-events-none fixed inset-0 z-0 bg-repeat opacity-40 dark:invert dark:opacity-[0.07]"
        style={{ backgroundImage: `url(${loginBgImg})` }}
      />
      <div className="relative z-10">
      <Navbar
        health={health}
        savedCount={savedSessions.length}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenSaved={() => {
          refreshSavedSessions();
          setIsSavedDrawerOpen(true);
        }}
        onJumpToWorkspace={scrollToWorkspace}
      />

      <LandingHero
        onStartAnalysis={scrollToWorkspace}
        onOpenProjects={() => {
          refreshSavedSessions();
          setIsSavedDrawerOpen(true);
        }}
        onLoadRestaurantSample={handleLoadRestaurantSample}
        intakeCard={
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
        }
      />

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <FreelancerDashboard
          sessions={savedSessions}
          activeId={analysis?.id}
          onSelectSession={handleSelectSession}
          onDeleteSession={handleDeleteSession}
          onNewBrief={scrollToWorkspace}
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

            <div className="no-print glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
              <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Scoping output views">
                <button
                  type="button"
                  role="tab"
                  aria-selected={outputTab === 'brief'}
                  onClick={() => setOutputTab('brief')}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                    outputTab === 'brief'
                      ? 'bg-[#1E2430] dark:bg-[#C2A15B] text-white dark:text-[#0E1420] shadow-sm'
                      : 'text-[#5e636b] dark:text-[#9CA6B8] hover:bg-[#EDE7DC]/70 dark:hover:bg-[#1E2940] hover:text-[#192231] dark:hover:text-[#F2EFE8]'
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
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                    outputTab === 'checklist'
                      ? 'bg-[#1E2430] dark:bg-[#C2A15B] text-white dark:text-[#0E1420] shadow-sm'
                      : 'text-[#5e636b] dark:text-[#9CA6B8] hover:bg-[#EDE7DC]/70 dark:hover:bg-[#1E2940] hover:text-[#192231] dark:hover:text-[#F2EFE8]'
                  }`}
                >
                  <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Deliverables Checklist</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      outputTab === 'checklist'
                        ? 'bg-white/20 dark:bg-black/15 text-white dark:text-[#0E1420]'
                        : 'bg-[#EDE7DC] dark:bg-[#1E2940] text-[#3f4652] dark:text-[#CBD3E0]'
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
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                    outputTab === 'questions'
                      ? 'bg-[#1E2430] dark:bg-[#C2A15B] text-white dark:text-[#0E1420] shadow-sm'
                      : 'text-[#5e636b] dark:text-[#9CA6B8] hover:bg-[#EDE7DC]/70 dark:hover:bg-[#1E2940] hover:text-[#192231] dark:hover:text-[#F2EFE8]'
                  }`}
                >
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Client Questions</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      outputTab === 'questions'
                        ? 'bg-white/20 dark:bg-black/15 text-white dark:text-[#0E1420]'
                        : 'bg-[#EDE7DC] dark:bg-[#1E2940] text-[#3f4652] dark:text-[#CBD3E0]'
                    }`}
                  >
                    {analysis.clarification_questions.length}
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={outputTab === 'cost'}
                  onClick={() => setOutputTab('cost')}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                    outputTab === 'cost'
                      ? 'bg-[#1E2430] dark:bg-[#C2A15B] text-white dark:text-[#0E1420] shadow-sm'
                      : 'text-[#5e636b] dark:text-[#9CA6B8] hover:bg-[#EDE7DC]/70 dark:hover:bg-[#1E2940] hover:text-[#192231] dark:hover:text-[#F2EFE8]'
                  }`}
                >
                  <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cost Estimate</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={outputTab === 'timeline'}
                  onClick={() => setOutputTab('timeline')}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                    outputTab === 'timeline'
                      ? 'bg-[#1E2430] dark:bg-[#C2A15B] text-white dark:text-[#0E1420] shadow-sm'
                      : 'text-[#5e636b] dark:text-[#9CA6B8] hover:bg-[#EDE7DC]/70 dark:hover:bg-[#1E2940] hover:text-[#192231] dark:hover:text-[#F2EFE8]'
                  }`}
                >
                  <CalendarRange className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Timeline</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={outputTab === 'changes'}
                  onClick={() => setOutputTab('changes')}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                    outputTab === 'changes'
                      ? 'bg-[#1E2430] dark:bg-[#C2A15B] text-white dark:text-[#0E1420] shadow-sm'
                      : 'text-[#5e636b] dark:text-[#9CA6B8] hover:bg-[#EDE7DC]/70 dark:hover:bg-[#1E2940] hover:text-[#192231] dark:hover:text-[#F2EFE8]'
                  }`}
                >
                  <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Scope Changes</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={outputTab === 'proposal'}
                  onClick={() => setOutputTab('proposal')}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                    outputTab === 'proposal'
                      ? 'bg-[#1E2430] dark:bg-[#C2A15B] text-white dark:text-[#0E1420] shadow-sm'
                      : 'text-[#5e636b] dark:text-[#9CA6B8] hover:bg-[#EDE7DC]/70 dark:hover:bg-[#1E2940] hover:text-[#192231] dark:hover:text-[#F2EFE8]'
                  }`}
                >
                  <FileCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Proposal</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setOutputTab(outputTab === 'all' ? 'brief' : 'all')}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-all ${
                  outputTab === 'all'
                    ? 'border-[#8C7A5B] dark:border-[#C2A15B] bg-[#8C7A5B]/15 text-[#252B37] dark:text-[#F2EFE8]'
                    : 'border-[#BEAF92]/45 dark:border-[#2C3A52] bg-white/80 dark:bg-[#192338] text-[#5e636b] dark:text-[#CBD3E0] hover:bg-[#EDE7DC]/70 dark:hover:bg-[#212E47] hover:text-[#252B37] dark:hover:text-[#F2EFE8]'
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
                onAddDeliverable={handleAddDeliverable}
                onEditDeliverableTitle={handleEditDeliverableTitle}
                onDeleteDeliverable={handleDeleteDeliverable}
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

            {(outputTab === 'cost' || outputTab === 'all') && (
              <CostEstimator
                analysisId={analysis.id}
                deliverablesCount={analysis.deliverables.length}
                onEstimateChange={setCostEstimate}
              />
            )}

            {(outputTab === 'timeline' || outputTab === 'all') && (
              <TimelinePlanner
                analysisId={analysis.id}
                confirmedTimeline={analysis.brief?.timeline}
                onTimelineChange={setTimelineData}
              />
            )}

            {(outputTab === 'changes' || outputTab === 'all') && (
              <ScopeChangeTracker analysisId={analysis.id} brief={analysis.brief} />
            )}

            {(outputTab === 'proposal' || outputTab === 'all') && (
              <ProposalGenerator
                title={analysis.title}
                brief={analysis.brief}
                deliverables={analysis.deliverables}
                costEstimate={costEstimate}
                timelineData={timelineData}
              />
            )}
          </div>
        )}
      </main>

      <footer className="no-print border-t border-[#E6E1D6] dark:border-[#263248] bg-white/85 dark:bg-[#121A2A]/90 py-6 mt-12 transition-colors">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 text-xs text-[#575B63] dark:text-[#9CA6B8] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            <strong className="font-serif text-sm text-[#192231] dark:text-[#F2EFE8]">BriefReady</strong> — Evidence-Backed AI Project Scoping Assistant
          </p>
          <p>
            Quote what&apos;s confirmed. Flag what&apos;s missing.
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
    </div>
  );
}
