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
  Loader2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  analyzeRequest,
  checkHealth,
  createDeliverable,
  deleteAnalysis,
  deleteDeliverable,
  fetchCurrentUser,
  getAnalysis,
  getStoredAuthToken,
  listAnalyses,
  logoutUser,
  setUnauthorizedHandler,
  setStoredAuthToken,
  submitFollowUp,
  updateBrief,
  updateDeliverable,
  updateQuestion,
  updateRequirement,
} from './api/client';
import AuthPanel from './components/AuthPanel';
import ClarificationQuestions from './components/ClarificationQuestions';
import CostEstimator from './components/CostEstimator';
import DeliverablesChecklist from './components/DeliverablesChecklist';
import FollowUpReplyPanel from './components/FollowUpReplyPanel';
import FreelancerDashboard from './components/FreelancerDashboard';
import HowItWorksSection from './components/HowItWorksSection';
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
import { SAMPLE_REQUESTS } from './data/sampleRequests';

export default function App() {
  const inputRef = useRef(null);
  const authEmailRef = useRef(null);
  const resultsRef = useRef(null);

  const [health, setHealth] = useState(null);
  const [authUser, setAuthUser] = useState(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(() => Boolean(getStoredAuthToken()));
  const [authMode, setAuthMode] = useState('register');
  const [sessionNotice, setSessionNotice] = useState('');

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

  const clearWorkspaceState = useCallback(() => {
    setRawText('');
    setAnalysis(null);
    setActiveReqId(null);
    setOutputTab('brief');
    setCostEstimate(null);
    setTimelineData(null);
    setSavedSessions([]);
    setIsSavedDrawerOpen(false);
    setError('');
    setFollowUpError('');
  }, []);

  const refreshSavedSessions = useCallback(async () => {
    if (!getStoredAuthToken()) return;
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
    setUnauthorizedHandler((detail) => {
      setAuthUser(null);
      clearWorkspaceState();
      setAuthMode('login');
      setSessionNotice(detail || 'Your session expired. Please log in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [clearWorkspaceState]);

  useEffect(() => {
    let cancelled = false;
    const token = getStoredAuthToken();
    if (!token) {
      setIsCheckingAuth(false);
      return;
    }

    fetchCurrentUser()
      .then((user) => {
        if (!cancelled) {
          setAuthUser(user);
          setSessionNotice('');
          refreshSavedSessions();
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err?.status === 401) {
          setStoredAuthToken(null);
          setAuthUser(null);
          setAuthMode('login');
          setSessionNotice('Your previous session expired. Please sign in again.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsCheckingAuth(false);
      });

    return () => {
      cancelled = true;
    };
  }, [refreshSavedSessions]);

  useEffect(() => {
    let cancelled = false;
    let attempt = 0;

    const pingHealth = async () => {
      try {
        const res = await checkHealth();
        if (!cancelled) {
          setHealth(res);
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
  }, []);

  const handleSelectAuthMode = useCallback((mode) => {
    setAuthMode(mode);
    setSessionNotice('');
    setTimeout(() => {
      document.getElementById('auth-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      authEmailRef.current?.focus();
    }, 80);
  }, []);

  const handleAuthSuccess = useCallback(
    (authData) => {
      clearWorkspaceState();
      setAuthUser(authData.user);
      setSessionNotice('');
      refreshSavedSessions();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [clearWorkspaceState, refreshSavedSessions]
  );

  const handleLogout = useCallback(async () => {
    await logoutUser();
    setAuthUser(null);
    clearWorkspaceState();
    setAuthMode('login');
    setSessionNotice('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [clearWorkspaceState]);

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
    <div id="top" className="min-h-screen bg-[#F6F4EF] text-[#192231]">
      <Navbar
        health={health}
        user={authUser}
        savedCount={savedSessions.length}
        onOpenAuth={handleSelectAuthMode}
        onLogout={handleLogout}
        onOpenSaved={() => {
          refreshSavedSessions();
          setIsSavedDrawerOpen(true);
        }}
        onJumpToWorkspace={scrollToWorkspace}
      />

      {isCheckingAuth ? (
        <main className="mx-auto flex max-w-6xl items-center justify-center px-4 py-28">
          <div className="glass-panel-elevated flex items-center gap-3 rounded-2xl px-6 py-4 text-sm text-[#192231]">
            <Loader2 className="h-4 w-4 animate-spin text-[#AC8E4C]" aria-hidden="true" />
            <span>Restoring your private scoping workspace...</span>
          </div>
        </main>
      ) : !authUser ? (
        <LandingHero
          onSelectAuthMode={handleSelectAuthMode}
          authCard={
            <AuthPanel
              mode={authMode}
              onChangeMode={setAuthMode}
              onAuthSuccess={handleAuthSuccess}
              emailInputRef={authEmailRef}
              sessionNotice={sessionNotice}
            />
          }
        />
      ) : (
        <>
          <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
          {/* Authenticated Private Workspace & Intake */}
          <section className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#AC8E4C]/35 bg-[#FAF6EC] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A6F34]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#AC8E4C]" aria-hidden="true" />
                <span>Private Workspace</span>
              </div>

              <h1 className="font-serif text-3xl font-bold tracking-tight text-[#192231] sm:text-4xl lg:leading-[1.12]">
                Welcome back,{' '}
                <span className="text-[#AC8E4C]">
                  {authUser.full_name ? authUser.full_name.split(' ')[0] : 'Freelancer'}
                </span>
              </h1>

              <p className="text-sm leading-relaxed text-[#575B63]">
                Quote what&apos;s confirmed. Flag what&apos;s missing. Every analysis, editable
                brief, deliverable, and follow-up saved here belongs privately to{' '}
                <strong className="font-semibold text-[#192231]">{authUser.email}</strong>.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleLoadRestaurantSample}
                  className="btn-secondary !rounded-lg text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#AC8E4C]" aria-hidden="true" />
                  <span>Try Restaurant Example</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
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
            </div>
          </section>

          <FreelancerDashboard
            userId={authUser.id}
            userEmail={authUser.email}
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
                      ? 'bg-[#1E2430] text-white shadow-sm'
                      : 'text-[#5e636b] hover:bg-[#EDE7DC]/70 hover:text-[#192231]'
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
                      ? 'bg-[#1E2430] text-white shadow-sm'
                      : 'text-[#5e636b] hover:bg-[#EDE7DC]/70 hover:text-[#192231]'
                  }`}
                >
                  <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Deliverables Checklist</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      outputTab === 'checklist'
                        ? 'bg-white/20 text-white'
                        : 'bg-[#EDE7DC] text-[#3f4652]'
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
                      ? 'bg-[#1E2430] text-white shadow-sm'
                      : 'text-[#5e636b] hover:bg-[#EDE7DC]/70 hover:text-[#192231]'
                  }`}
                >
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Client Questions</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      outputTab === 'questions'
                        ? 'bg-white/20 text-white'
                        : 'bg-[#EDE7DC] text-[#3f4652]'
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
                      ? 'bg-[#1E2430] text-white shadow-sm'
                      : 'text-[#5e636b] hover:bg-[#EDE7DC]/70 hover:text-[#192231]'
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
                      ? 'bg-[#1E2430] text-white shadow-sm'
                      : 'text-[#5e636b] hover:bg-[#EDE7DC]/70 hover:text-[#192231]'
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
                      ? 'bg-[#1E2430] text-white shadow-sm'
                      : 'text-[#5e636b] hover:bg-[#EDE7DC]/70 hover:text-[#192231]'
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
                      ? 'bg-[#1E2430] text-white shadow-sm'
                      : 'text-[#5e636b] hover:bg-[#EDE7DC]/70 hover:text-[#192231]'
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
                    ? 'border-[#8C7A5B] bg-[#8C7A5B]/15 text-[#252B37]'
                    : 'border-[#BEAF92]/45 bg-white/80 text-[#5e636b] hover:bg-[#EDE7DC]/70 hover:text-[#252B37]'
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

          <HowItWorksSection
            isAuthenticated
            onTryExample={handleLoadRestaurantSample}
          />
        </>
      )}

      <footer className="no-print border-t border-[#E6E1D6] bg-white/85 py-6 mt-12">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 text-xs text-[#575B63] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            <strong className="font-serif text-sm text-[#192231]">BriefReady</strong> — Evidence-Backed AI Project Scoping Assistant
          </p>
          <p>
            Quote what&apos;s confirmed. Flag what&apos;s missing.
          </p>
        </div>
      </footer>

      {authUser && (
        <SavedSessionsPanel
          isOpen={isSavedDrawerOpen}
          userId={authUser.id}
          sessions={savedSessions}
          activeId={analysis?.id}
          isLoading={isLoadingSessions}
          onClose={() => setIsSavedDrawerOpen(false)}
          onSelectSession={handleSelectSession}
          onDeleteSession={handleDeleteSession}
        />
      )}
    </div>
  );
}
