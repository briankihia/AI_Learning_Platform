import React, { useState, useEffect } from "react";
import {
  Sparkles,
  Flame,
  Zap,
  Target,
  Trophy,
  BrainCircuit,
  Settings,
  BookOpen,
  CheckCircle2,
  XCircle,
  Clock,
  TrendingUp,
  ShieldAlert,
  HelpCircle,
  Lightbulb,
  Plus,
  Layers,
  ArrowRight,
  RefreshCw,
  Award
} from "lucide-react";
import { Card } from "../ui/Card";
import { PrimaryButton, SecondaryButton } from "../ui/Button";
import { Pill } from "../ui/Pill";
import { MarkdownRenderer } from "../ui/MarkdownRenderer";
import { FeynmanModal } from "../ui/FeynmanModal";
import { api } from "../../services/api";

const PERSONAS = {
  MENTOR: {
    name: "Sophia (Empathetic Socratic Guide)",
    shortName: "Sophia",
    avatar: "🦉",
    tone: "Warm, exploratory questions that help you realize the solution yourself.",
    badgeColor: "bg-indigo-100 text-indigo-800 border-indigo-200"
  },
  COACH: {
    name: "Coach Marcus (High-Intensity Drill Master)",
    shortName: "Marcus",
    avatar: "⚡",
    tone: "Direct, motivating, and performance-focused feedback.",
    badgeColor: "bg-amber-100 text-amber-800 border-amber-200"
  },
  STORYTELLER: {
    name: "Eli (Metaphor & Storytelling Master)",
    shortName: "Eli",
    avatar: "🎨",
    tone: "Translates abstract formulas into everyday sports, gaming, and real-world mechanics.",
    badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-200"
  },
  PATIENT_GUIDE: {
    name: "Aria (Step-by-Step Patience Anchor)",
    shortName: "Aria",
    avatar: "🌱",
    tone: "Breaks complex problems down into tiny, low-anxiety micro-steps.",
    badgeColor: "bg-purple-100 text-purple-800 border-purple-200"
  }
};

const normalizePersonaKey = (key) => {
  if (!key) return "MENTOR";
  const upper = String(key).toUpperCase();
  if (upper.includes("MARCUS") || upper === "COACH") return "COACH";
  if (upper.includes("ELI") || upper === "STORYTELLER") return "STORYTELLER";
  if (upper.includes("ARIA") || upper === "PATIENT_GUIDE") return "PATIENT_GUIDE";
  return "MENTOR";
};

export function TrainerHub({ onNavigateToPractice }) {
  const [profile, setProfile] = useState(null);
  const [workout, setWorkout] = useState(null);
  const [masteryList, setMasteryList] = useState([]);
  const [memories, setMemories] = useState([]);
  const [readiness, setReadiness] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Daily Workout Step State
  const [activeStepTab, setActiveStepTab] = useState("warmup"); // 'warmup' | 'core' | 'boss'
  const [stepAnswer, setStepAnswer] = useState("");
  const [stepLoading, setStepLoading] = useState(false);
  const [stepFeedback, setStepFeedback] = useState(null);
  const [showHint, setShowHint] = useState(false);

  // Preferences Modal State
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [editPersona, setEditPersona] = useState("MENTOR");
  const [editPacing, setEditPacing] = useState("BALANCED");
  const [editInterests, setEditInterests] = useState([]);
  const [newInterestInput, setNewInterestInput] = useState("");
  const [editTargetGoal, setEditTargetGoal] = useState("");
  const [editExamDate, setEditExamDate] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  // Feynman Arena Modal
  const [feynmanOpen, setFeynmanOpen] = useState(false);
  const [feynmanTopic, setFeynmanTopic] = useState("");

  const loadAllTrainerData = async () => {
    setLoading(true);
    setError("");
    try {
      const [profData, workData, mastData, memData, readData] = await Promise.all([
        api.trainer.getProfile().catch(() => null),
        api.trainer.getDailyWorkout().catch(() => null),
        api.trainer.getMasteryMatrix().catch(() => []),
        api.trainer.getMemories().catch(() => []),
        api.trainer.getReadiness().catch(() => null)
      ]);

      setProfile(profData);
      setWorkout(workData);
      setMasteryList(mastData || []);
      setMemories(memData || []);
      setReadiness(readData);

      // Initialize form values for settings
      if (profData) {
        setEditPersona(normalizePersonaKey(profData.coaching_persona));
        setEditPacing(profData.preferred_pacing || "BALANCED");
        setEditInterests(profData.learning_interests || ["Gaming", "Space Exploration"]);
        setEditTargetGoal(profData.target_goal || "");
        setEditExamDate(profData.target_exam_date ? profData.target_exam_date.slice(0, 10) : "");
      }

      // Default active workout tab
      if (workData) {
        if (!workData.warmup_done) setActiveStepTab("warmup");
        else if (!workData.core_done) setActiveStepTab("core");
        else if (!workData.boss_done) setActiveStepTab("boss");
        else setActiveStepTab("warmup");
      }
    } catch (err) {
      console.error("Failed to load trainer data:", err);
      setError("Unable to load AI Trainer dashboard. Please check your connection.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllTrainerData();
  }, []);

  const handleStepTabChange = (tabKey) => {
    setActiveStepTab(tabKey);
    setStepAnswer("");
    setStepFeedback(null);
    setShowHint(false);
  };

  const handleWorkoutStepSubmit = async (e) => {
    e?.preventDefault();
    if (!stepAnswer.trim() || stepLoading) return;

    setStepLoading(true);
    setStepFeedback(null);

    try {
      // Evaluate current answer
      const activeItem = getActiveWorkoutItem();
      const correctAnswer = (activeItem?.correct_answer || "").toLowerCase().trim();
      const givenAnswer = stepAnswer.toLowerCase().trim();
      const isCorrect = correctAnswer ? (givenAnswer === correctAnswer || givenAnswer.includes(correctAnswer) || correctAnswer.includes(givenAnswer)) : true;

      const res = await api.trainer.completeWorkoutStep(
        activeStepTab,
        isCorrect,
        stepAnswer
      );

      setStepFeedback({
        isCorrect,
        explanation: activeItem?.step_by_step_solution?.join(" → ") || "Great effort! Rep recorded by your trainer."
      });

      // Update local workout state
      setWorkout((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          warmup_done: activeStepTab === "warmup" ? true : prev.warmup_done,
          core_done: activeStepTab === "core" ? true : prev.core_done,
          boss_done: activeStepTab === "boss" ? true : prev.boss_done,
          xp_earned: res.workout?.xp_earned || prev.xp_earned + 25,
          status: res.workout?.status || prev.status
        };
      });

      // Update profile XP & streak
      if (profile) {
        setProfile((prev) => ({
          ...prev,
          total_xp: (prev?.total_xp || 0) + (isCorrect ? 25 : 10)
        }));
      }

      // Refresh mastery matrix
      api.trainer.getMasteryMatrix().then((m) => setMasteryList(m || [])).catch(() => {});
    } catch (err) {
      setError(err.message || "Failed to submit workout step response.");
    } finally {
      setStepLoading(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e?.preventDefault();
    setSavingSettings(true);
    try {
      const updated = await api.trainer.updateProfile({
        coaching_persona: editPersona,
        preferred_pacing: editPacing,
        learning_interests: editInterests,
        target_goal: editTargetGoal || null,
        target_exam_date: editExamDate ? new Date(editExamDate).toISOString() : null
      });
      setProfile(updated);
      setShowSettingsModal(false);
      const readData = await api.trainer.getReadiness().catch(() => null);
      setReadiness(readData);
    } catch (err) {
      alert("Failed to save coach settings: " + err.message);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddInterest = () => {
    if (newInterestInput.trim() && !editInterests.includes(newInterestInput.trim())) {
      setEditInterests([...editInterests, newInterestInput.trim()]);
      setNewInterestInput("");
    }
  };

  const handleRemoveInterest = (tag) => {
    setEditInterests(editInterests.filter((t) => t !== tag));
  };

  const openFeynmanForConcept = (conceptName) => {
    setFeynmanTopic(conceptName);
    setFeynmanOpen(true);
  };

  const getActiveWorkoutItem = () => {
    if (!workout) return null;
    if (activeStepTab === "warmup") return workout.warmup_items?.[0] || null;
    if (activeStepTab === "core") return workout.core_items?.[0] || null;
    if (activeStepTab === "boss") return workout.boss_item || null;
    return null;
  };

  const isCurrentTabDone = () => {
    if (!workout) return false;
    if (activeStepTab === "warmup") return workout.warmup_done;
    if (activeStepTab === "core") return workout.core_done;
    if (activeStepTab === "boss") return workout.boss_done;
    return false;
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-slate-500 gap-3">
        <div className="h-10 w-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm font-medium">Synthesizing personalized cognitive graph...</p>
      </div>
    );
  }

  const personaKey = normalizePersonaKey(profile?.coaching_persona);
  const activePersonaInfo = PERSONAS[personaKey] || PERSONAS.MENTOR;

  const completedStepsCount = (workout?.warmup_done ? 1 : 0) + (workout?.core_done ? 1 : 0) + (workout?.boss_done ? 1 : 0);
  const isWorkoutFinished = completedStepsCount === 3;

  const totalXp = profile?.total_xp || 0;
  const currentLevel = Math.floor(totalXp / 250) + 1;
  const xpInCurrentLevel = totalXp % 250;
  const xpToNextLevel = 250 - xpInCurrentLevel;
  const levelProgressPct = Math.min(100, Math.round((xpInCurrentLevel / 250) * 100));

  const activeItem = getActiveWorkoutItem();

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{error}</span>
          <button
            onClick={loadAllTrainerData}
            className="ml-auto text-xs font-bold underline cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* 1. Coach & Learner Profile Banner */}
      <Card className="p-6 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white border-0 shadow-xl overflow-hidden relative">
        <div className="absolute right-0 top-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="h-16 w-16 rounded-2xl bg-indigo-600/30 border border-indigo-400/30 flex items-center justify-center text-3xl shadow-inner backdrop-blur-sm">
              {activePersonaInfo.avatar}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="text-[10px] uppercase font-bold tracking-widest text-indigo-300 font-mono">
                  Personal AI Academic Trainer
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-200 border border-indigo-400/30">
                  {activePersonaInfo.shortName} Mode
                </span>
              </div>
              <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                {activePersonaInfo.name}
              </h1>
              <p className="text-xs text-indigo-200/80 mt-1 max-w-xl">
                {activePersonaInfo.tone}
              </p>

              {/* Custom Metaphor Anchors */}
              <div className="flex items-center gap-1.5 mt-3 flex-wrap">
                <span className="text-[11px] text-slate-400 font-medium">Analogy Anchors:</span>
                {(profile?.learning_interests || ["Science", "Real-world Applications"]).map((interest, i) => (
                  <span
                    key={i}
                    className="text-[10px] font-medium bg-white/10 hover:bg-white/20 border border-white/15 px-2 py-0.5 rounded-md text-slate-200"
                  >
                    ✨ {interest}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Learner Stats & Badges */}
          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
            {/* Level & XP Box */}
            <div className="bg-white/10 backdrop-blur-md rounded-xl p-3 border border-white/10 flex-1 sm:flex-initial min-w-[130px]">
              <div className="flex items-center justify-between text-[11px] text-indigo-200 mb-1">
                <span className="font-semibold">Level {currentLevel}</span>
                <span className="font-mono text-[10px]">{totalXp} XP</span>
              </div>
              <div className="w-full bg-white/20 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-amber-400 to-indigo-400 h-full rounded-full transition-all duration-500"
                  style={{ width: `${levelProgressPct}%` }}
                ></div>
              </div>
              <p className="text-[9px] text-slate-400 mt-1 font-mono">{xpToNextLevel} XP to Lvl {currentLevel + 1}</p>
            </div>

            {/* Streak Counter */}
            <div className="bg-white/10 backdrop-blur-md rounded-xl p-3 border border-white/10 flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-lg bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-400">
                <Flame className="h-5 w-5 fill-amber-400" />
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Streak</p>
                <p className="text-sm font-bold text-amber-300 font-mono">
                  {profile?.current_streak_days || 1} Days
                </p>
              </div>
            </div>

            {/* Grit Score */}
            <div className="bg-white/10 backdrop-blur-md rounded-xl p-3 border border-white/10 flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-400">
                <Trophy className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Grit Rating</p>
                <p className="text-sm font-bold text-emerald-300 font-mono">
                  {profile?.grit_score || 90}%
                </p>
              </div>
            </div>

            {/* Settings & Coach Customizer */}
            <button
              onClick={() => setShowSettingsModal(true)}
              className="p-3 bg-white/10 hover:bg-white/20 rounded-xl border border-white/15 text-white transition-all cursor-pointer flex items-center justify-center"
              title="Personalize Coach & Persona"
            >
              <Settings className="h-5 w-5" />
            </button>
          </div>
        </div>
      </Card>

      {/* 2. Main Two-Column Layout: Daily Workout on Left, Knowledge Matrix & Readiness on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Today's 3-Stage Daily Cognitive Workout */}
        <div className="lg:col-span-7 space-y-6">
          <Card className="p-6 border border-indigo-100 shadow-sm">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-xs">
                  <Zap className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="font-bold text-slate-900 text-base">Today's Daily Cognitive Workout</h2>
                  <p className="text-xs text-slate-500">
                    3 targeted micro-reps designed to build long-term retention & repair blindspots.
                  </p>
                </div>
              </div>
              <Pill tone={isWorkoutFinished ? "green" : "indigo"}>
                {isWorkoutFinished ? "Workout Complete 🎉" : `${completedStepsCount} / 3 Completed`}
              </Pill>
            </div>

            {/* 3 Workout Stages Tabs */}
            <div className="grid grid-cols-3 gap-2 mb-6">
              {[
                {
                  key: "warmup",
                  label: "1. Spaced Retrieval",
                  type: "Warm-Up Rep",
                  done: workout?.warmup_done,
                  xp: 15
                },
                {
                  key: "core",
                  label: "2. Weak-Spot Drill",
                  type: "Targeted Core",
                  done: workout?.core_done,
                  xp: 25
                },
                {
                  key: "boss",
                  label: "3. Boss Challenge",
                  type: "Deep Synthesis",
                  done: workout?.boss_done,
                  xp: 50
                }
              ].map((stage) => {
                const isSelected = activeStepTab === stage.key;
                return (
                  <button
                    key={stage.key}
                    onClick={() => handleStepTabChange(stage.key)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer relative ${
                      isSelected
                        ? "border-indigo-600 bg-indigo-50/50 shadow-xs ring-2 ring-indigo-500/20"
                        : stage.done
                        ? "border-emerald-200 bg-emerald-50/30 hover:bg-emerald-50/60 text-slate-700"
                        : "border-slate-200 hover:border-indigo-200 bg-white hover:bg-slate-50 text-slate-600"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider font-mono text-slate-400">
                        {stage.type}
                      </span>
                      {stage.done ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <span className="text-[10px] font-bold text-indigo-600">+{stage.xp} XP</span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-slate-800 line-clamp-1">{stage.label}</p>
                  </button>
                );
              })}
            </div>

            {/* Active Step Arena */}
            {activeItem ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-mono">
                      {activeItem.concept_tag || "General Mastery"} • {activeItem.difficulty || "Medium"}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      Target Rep
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 mb-1">{activeItem.title}</h3>
                  
                  {/* Formatted Question Text */}
                  <div className="text-xs font-medium text-slate-800 bg-white p-3.5 rounded-lg border border-slate-200 mt-2">
                    <MarkdownRenderer content={activeItem.question_text || "Solve the problem presented above."} />
                  </div>
                </div>

                {/* Freeform Answer Input */}
                {!isCurrentTabDone() && !stepFeedback && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                      Your Solution / Answer:
                    </label>
                    <textarea
                      rows={3}
                      value={stepAnswer}
                      onChange={(e) => setStepAnswer(e.target.value)}
                      placeholder="Type your answer, formula, or steps here..."
                      className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white text-slate-800 outline-none"
                    />
                  </div>
                )}

                {/* Socratic Hint Drawer */}
                {activeItem.hint && !isCurrentTabDone() && !stepFeedback && (
                  <div>
                    {showHint ? (
                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2">
                        <Lightbulb className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold text-[11px] uppercase tracking-wider text-amber-700">Coach's Guiding Hint</p>
                          <MarkdownRenderer content={activeItem.hint} />
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowHint(true)}
                        className="text-xs font-semibold text-amber-600 hover:text-amber-700 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Lightbulb className="h-3.5 w-3.5" />
                        <span>Need a Socratic nudge? View Coach Hint</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Step Action Buttons */}
                {!isCurrentTabDone() && !stepFeedback ? (
                  <div className="flex items-center justify-end gap-3 pt-2">
                    <PrimaryButton
                      onClick={handleWorkoutStepSubmit}
                      disabled={!stepAnswer.trim() || stepLoading}
                    >
                      {stepLoading ? (
                        <>
                          <div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                          <span>Evaluating...</span>
                        </>
                      ) : (
                        <>
                          <span>Check Workout Step</span>
                          <ArrowRight className="h-4 w-4 ml-1" />
                        </>
                      )}
                    </PrimaryButton>
                  </div>
                ) : (
                  /* Step Completion & Feedback Card */
                  <div className="p-4 rounded-xl border bg-emerald-50/50 border-emerald-200 text-emerald-950">
                    <div className="flex items-center gap-2 mb-2">
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                      <span className="font-bold text-sm text-emerald-800">
                        {stepFeedback?.isCorrect !== false ? "Step Rep Completed (+XP Recorded)!" : "Effort Logged & Analyzed!"}
                      </span>
                    </div>
                    {activeItem.step_by_step_solution && (
                      <div className="text-xs text-slate-700 mt-2 bg-white/80 p-3 rounded-lg border border-slate-200">
                        <p className="font-bold text-slate-900 mb-1">Step-by-Step Solution Breakdown:</p>
                        {Array.isArray(activeItem.step_by_step_solution) ? (
                          <ul className="list-disc list-inside space-y-1">
                            {activeItem.step_by_step_solution.map((sol, i) => (
                              <li key={i}>{sol}</li>
                            ))}
                          </ul>
                        ) : (
                          <MarkdownRenderer content={String(activeItem.step_by_step_solution)} />
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-700">All workout reps for today are complete!</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Check back tomorrow or enter the Teach-the-AI arena below.</p>
              </div>
            )}
          </Card>

          {/* Teach the AI (Feynman Technique) Banner */}
          <Card className="p-6 bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 border border-indigo-200 shadow-sm relative overflow-hidden">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-600 text-white font-mono">
                    Deep Mastery Arena
                  </span>
                  <span className="text-xs font-semibold text-purple-700">Feynman Technique</span>
                </div>
                <h3 className="font-bold text-slate-900 text-base">
                  Teach the AI & Prove Concept Mastery
                </h3>
                <p className="text-xs text-slate-600 max-w-lg leading-relaxed">
                  Turn the tables! Teach an AI peer ("Alex", "Jordan", or "Sam"). If you can explain the core intuition without jargon and answer their edge-case questions, you truly master the topic.
                </p>
                <div className="pt-2 flex items-center gap-3">
                  <PrimaryButton
                    onClick={() => {
                      setFeynmanTopic("Quadratic Roots & Factoring");
                      setFeynmanOpen(true);
                    }}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    <BrainCircuit className="h-4 w-4 mr-1.5" />
                    <span>Enter Teach-the-AI Arena</span>
                  </PrimaryButton>
                </div>
              </div>
              <div className="hidden sm:flex h-16 w-16 rounded-2xl bg-indigo-600/10 border border-indigo-300 items-center justify-center text-indigo-600 text-2xl shrink-0">
                <BrainCircuit className="h-8 w-8 text-indigo-600" />
              </div>
            </div>
          </Card>
        </div>

        {/* Right Column: Knowledge Mastery Matrix (BKT) & Exam Readiness Forecaster */}
        <div className="lg:col-span-5 space-y-6">
          {/* Exam Readiness & Goal Forecaster */}
          {readiness && (
            <Card className="p-5 border border-indigo-100 shadow-sm bg-white">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Target className="h-4.5 w-4.5 text-indigo-600" />
                  <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                    Exam Readiness Forecaster
                  </h3>
                </div>
                <Pill tone={readiness.estimated_readiness_pct >= 70 ? "green" : "amber"}>
                  {readiness.estimated_readiness_pct >= 85 ? "Peak Ready" : readiness.estimated_readiness_pct >= 70 ? "On Track" : "Building Foundations"}
                </Pill>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-slate-400 font-semibold uppercase block">Goal</span>
                    <p className="text-xs font-bold text-slate-800">{readiness.target_goal || "Master Core Curriculum"}</p>
                  </div>
                  {readiness.days_remaining != null && (
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 font-semibold uppercase block">Countdown</span>
                      <p className="text-xs font-bold text-indigo-600 font-mono">
                        {readiness.days_remaining} Days Remaining
                      </p>
                    </div>
                  )}
                </div>

                {/* Score & Readiness Gauge */}
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-600">Mastery Readiness Probability</span>
                    <span className="font-bold text-indigo-700 font-mono">
                      {readiness.estimated_readiness_pct || 50}%
                    </span>
                  </div>
                  <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-indigo-600 h-full rounded-full transition-all duration-500"
                      style={{ width: `${readiness.estimated_readiness_pct || 50}%` }}
                    ></div>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1.5">
                    <span>Mastered: <strong className="text-emerald-600">{readiness.mastered_concepts_count || 0}</strong></span>
                    <span>Struggling: <strong className="text-amber-600">{readiness.struggling_concepts_count || 0}</strong></span>
                  </div>
                </div>

                {readiness.coaching_verdict && (
                  <p className="text-[11px] text-slate-600 italic bg-indigo-50/50 p-2.5 rounded-lg border border-indigo-100">
                    {readiness.coaching_verdict}
                  </p>
                )}
              </div>
            </Card>
          )}

          {/* Cognitive Concept Mastery Matrix (BKT) */}
          <Card className="p-5 border border-indigo-100 shadow-sm bg-white">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Layers className="h-4.5 w-4.5 text-indigo-600" />
                <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                  Concept Mastery Matrix (BKT)
                </h3>
              </div>
              <span className="text-[10px] font-mono text-slate-400 font-semibold">
                {masteryList.length} Concepts Tracked
              </span>
            </div>

            <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
              {masteryList.length > 0 ? (
                masteryList.map((concept, idx) => {
                  const pct = Math.round((concept.mastery_score || 0.5) * 100);
                  let tierLabel = "🌱 Novice";
                  let tierColor = "text-slate-500";
                  let barColor = "bg-slate-400";
                  if (pct >= 85) {
                    tierLabel = "👑 Mastered";
                    tierColor = "text-emerald-700 font-bold";
                    barColor = "bg-emerald-500";
                  } else if (pct >= 70) {
                    tierLabel = "🌳 Proficient";
                    tierColor = "text-indigo-700 font-semibold";
                    barColor = "bg-indigo-600";
                  } else if (pct >= 40) {
                    tierLabel = "🌿 Developing";
                    tierColor = "text-amber-700 font-semibold";
                    barColor = "bg-amber-500";
                  }

                  return (
                    <div
                      key={concept.id || idx}
                      className="p-3 rounded-xl border border-slate-100 hover:border-indigo-100 bg-slate-50/40 hover:bg-indigo-50/20 transition-all group"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-semibold text-slate-800 group-hover:text-indigo-700 transition-colors">
                          {concept.concept_tag}
                        </span>
                        <span className={`text-[10px] ${tierColor}`}>{tierLabel} ({pct}%)</span>
                      </div>
                      
                      <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden my-1.5">
                        <div
                          className={`${barColor} h-full rounded-full transition-all duration-300`}
                          style={{ width: `${pct}%` }}
                        ></div>
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
                        <span>{concept.correct_count || 0} / {concept.total_attempts || 0} reps accurate</span>
                        <div className="flex items-center gap-2">
                          {concept.is_due_for_review && (
                            <span className="text-amber-600 font-bold flex items-center gap-0.5">
                              <Clock className="h-3 w-3" /> Due for Review
                            </span>
                          )}
                          <button
                            onClick={() => openFeynmanForConcept(concept.concept_tag)}
                            className="text-indigo-600 hover:text-indigo-800 font-bold hover:underline cursor-pointer"
                          >
                            Teach AI &rarr;
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-6 text-slate-400">
                  <p className="text-xs">No concepts recorded yet.</p>
                  <p className="text-[10px] mt-1">Complete assignments or daily workouts to populate your knowledge graph!</p>
                </div>
              )}
            </div>
          </Card>

          {/* Active Blindspots Vault */}
          {memories.length > 0 && (
            <Card className="p-5 border border-indigo-100 shadow-sm bg-white">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4.5 w-4.5 text-amber-500" />
                  <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                    Cognitive Blindspots Vault
                  </h3>
                </div>
                <span className="text-[10px] font-mono text-amber-600 font-bold">
                  {memories.filter((m) => m.is_active).length} Active
                </span>
              </div>

              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {memories.map((mem, idx) => (
                  <div
                    key={mem.id || idx}
                    className="p-2.5 rounded-lg border border-amber-100 bg-amber-50/30 text-xs"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-amber-900 text-[11px]">{mem.summary}</span>
                      <span className="text-[9px] uppercase font-mono px-1.5 py-0.2 rounded bg-amber-200/60 text-amber-800">
                        {mem.memory_type}
                      </span>
                    </div>
                    {mem.context && (
                      <p className="text-slate-600 text-[11px] leading-relaxed">{mem.context}</p>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* 3. Coach Settings & Preferences Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 animate-scale-in max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Settings className="h-5 w-5 text-indigo-600" />
                <h3 className="font-bold text-slate-900 text-base">Personalize Your AI Trainer</h3>
              </div>
              <button
                onClick={() => setShowSettingsModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-4 py-4">
              {/* Persona Picker */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Select Coach Persona
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(PERSONAS).map(([key, cfg]) => {
                    const isSelected = editPersona === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setEditPersona(key)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? "border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-500/20"
                            : "border-slate-200 hover:border-slate-300 bg-white"
                        }`}
                      >
                        <div className="text-2xl mb-1">{cfg.avatar}</div>
                        <p className="text-xs font-bold text-slate-900">{cfg.shortName}</p>
                        <p className="text-[10px] text-slate-500 line-clamp-2 mt-0.5">{cfg.tone}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Learning Velocity / Pacing */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Pacing Velocity
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: "GENTLE", label: "🌱 Gentle" },
                    { key: "BALANCED", label: "⚖️ Balanced" },
                    { key: "ACCELERATED", label: "🚀 Accelerated" }
                  ].map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => setEditPacing(v.key)}
                      className={`py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                        editPacing === v.key
                          ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Metaphor Interests Tags */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Personal Metaphor Interests (Coach uses these for analogies)
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {editInterests.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 font-medium"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => handleRemoveInterest(tag)}
                        className="text-indigo-400 hover:text-indigo-700 ml-0.5 cursor-pointer"
                      >
                        &times;
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newInterestInput}
                    onChange={(e) => setNewInterestInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddInterest();
                      }
                    }}
                    placeholder="e.g. Basketball, Anime, Music, Space, Chess"
                    className="flex-1 text-xs p-2.5 rounded-xl border border-slate-200 bg-white text-slate-800"
                  />
                  <SecondaryButton type="button" onClick={handleAddInterest}>
                    <Plus className="h-3.5 w-3.5" />
                  </SecondaryButton>
                </div>
              </div>

              {/* Target Goal & Date */}
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Target Goal / Exam
                  </label>
                  <input
                    type="text"
                    value={editTargetGoal}
                    onChange={(e) => setEditTargetGoal(e.target.value)}
                    placeholder="e.g. AP Calculus AB, SAT Math"
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-white text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Target Date
                  </label>
                  <input
                    type="date"
                    value={editExamDate}
                    onChange={(e) => setEditExamDate(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-white text-slate-800"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <SecondaryButton type="button" onClick={() => setShowSettingsModal(false)}>
                  Cancel
                </SecondaryButton>
                <PrimaryButton type="submit" disabled={savingSettings}>
                  {savingSettings ? "Saving..." : "Save Trainer Preferences"}
                </PrimaryButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Teach-the-AI (Feynman Technique) Modal */}
      <FeynmanModal
        isOpen={feynmanOpen}
        onClose={() => setFeynmanOpen(false)}
        initialTopic={feynmanTopic}
        onSessionCompleted={() => {
          loadAllTrainerData();
        }}
      />
    </div>
  );
}
