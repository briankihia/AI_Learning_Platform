import React, { useState, useEffect, useRef } from "react";
import {
  Upload,
  FolderOpen,
  FileText,
  FileUp,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Sparkles,
  AlertCircle,
  Send,
  MessageCircle,
  Terminal,
  TrendingUp,
  Edit2,
  BookOpen,
  Trash2,
  Clock,
  History
} from "lucide-react";
import { Card } from "../ui/Card";
import { SubTabs } from "../ui/SubTabs";
import { Pill } from "../ui/Pill";
import { PrimaryButton, SecondaryButton } from "../ui/Button";
import { api } from "../../services/api";
import { CodePlayground } from "../ui/CodePlayground";
import { MarkdownRenderer } from "../ui/MarkdownRenderer";
import { ScratchpadCanvas } from "../ui/ScratchpadCanvas";
import { MathToolbar } from "../ui/MathToolbar";
import { StudyGuideModal } from "../ui/StudyGuideModal";
import { TrainerHub } from "./TrainerHub";


function SocraticChat({ submissionId, onCorrectAttempt }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const chatEndRef = useRef(null);

  const loadChatState = async () => {
    try {
      const state = await api.socratic.getChatState(submissionId);
      setMessages(state.chat_history || []);
    } catch (err) {
      console.error("Failed to load chat history: ", err);
    }
  };

  useEffect(() => {
    loadChatState();
  }, [submissionId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async (text) => {
    if (!text.trim()) return;
    setError("");
    setInput("");
    setLoading(true);

    const userMsg = { role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);

    try {
      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

      await api.socratic.chatStream(
        submissionId,
        text,
        (chunk) => {
          setMessages((prev) => {
            const next = [...prev];
            const last = next[next.length - 1];
            if (last && last.role === "assistant") {
              last.content += chunk;
            }
            return next;
          });
        },
        async () => {
          setLoading(false);
          await loadChatState();
        }
      );
    } catch (err) {
      setError("Failed to connect to Socratic Tutor. Please retry.");
      setLoading(false);
    }
  };

  return (
    <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/30 p-4 shadow-sm">
      <div className="flex items-center gap-2 mb-3">
        <div className="h-6 w-6 rounded-full bg-indigo-600 flex items-center justify-center">
          <Sparkles className="h-3.5 w-3.5 text-white" />
        </div>
        <span className="text-xs font-semibold text-indigo-700 uppercase tracking-wide">
          Socratic AI Tutor
        </span>
      </div>

      {messages.some((m) => m.role === "teacher") && (
        <div className="bg-amber-100/90 border border-amber-300 rounded-xl p-2.5 mb-3 flex items-center justify-between gap-2 text-xs text-amber-950 animate-fade-in shadow-xs">
          <div className="flex items-center gap-2">
            <span className="text-base">👨‍🏫</span>
            <span className="font-bold">Your teacher added a guidance note to help you solve this!</span>
          </div>
          <span className="text-[10px] uppercase font-bold text-amber-800 bg-amber-200/80 px-2 py-0.5 rounded-md shrink-0">
            Teacher Hint
          </span>
        </div>
      )}

      {error && (
        <div className="text-xs text-red-600 bg-red-50 border border-red-200 p-2.5 rounded-lg mb-3 flex items-center gap-1.5">
          <AlertCircle className="h-3.5 w-3.5" /> {error}
        </div>
      )}

      <div className="space-y-2.5 mb-3 max-h-64 overflow-y-auto pr-1">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                m.role === "user"
                  ? "bg-indigo-600 text-white rounded-br-sm"
                  : m.role === "teacher"
                  ? "bg-amber-50 border-2 border-amber-300 text-amber-950 rounded-bl-sm font-medium"
                  : "bg-white border border-slate-200 text-slate-700 rounded-bl-sm"
              }`}
            >
              {m.role === "teacher" && (
                <span className="flex items-center gap-1 font-bold text-[10px] uppercase tracking-wider text-amber-800 mb-1">
                  👨‍🏫 Teacher Guidance Note
                </span>
              )}
              <MarkdownRenderer content={m.content} />
            </div>
          </div>
        ))}
        <div ref={chatEndRef} />
      </div>

      <div className="space-y-2">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
            onKeyDown={(e) => e.key === "Enter" && handleSend(input)}
            placeholder={loading ? "Tutor is streaming guidance..." : "Type your reasoning..."}
            className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 transition-all duration-200"
          />
          <button
            onClick={() => handleSend(input)}
            disabled={loading || !input.trim()}
            className="rounded-xl bg-indigo-600 text-white p-2.5 hover:bg-indigo-700 transition-all duration-200 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
        <MathToolbar
          currentInput={input}
          onInsertSymbol={(sym) => setInput((prev) => prev + sym)}
        />

      </div>
    </div>
  );
}

export const SelfGuidedPortal = ({ tab, onChangeTab }) => {

  const [title, setTitle] = useState("");
  const [file, setFile] = useState(null);
  const [questionType, setQuestionType] = useState("AUTO");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showPlayground, setShowPlayground] = useState(false);
  const [showScratchpad, setShowScratchpad] = useState(false);
  
  // AI Generator state
  const [createMode, setCreateMode] = useState("AI"); // 'AI' | 'PDF'
  const [topic, setTopic] = useState("");
  const [gradeLevel, setGradeLevel] = useState("High School");
  const [difficulty, setDifficulty] = useState("Medium");
  const [numQuestions, setNumQuestions] = useState(3);
  
  const fileRef = useRef(null);

  // Vault/Practice States
  const [vaultAssignments, setVaultAssignments] = useState([]);
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [submissions, setSubmissions] = useState({});
  const [activeSubmissionId, setActiveSubmissionId] = useState({});
  const [conversations, setConversations] = useState({});


  // Personalized Study Guide State & Vault Cache
  const [savedStudyGuides, setSavedStudyGuides] = useState([]);
  const [studyGuideData, setStudyGuideData] = useState(null);
  const [loadingStudyGuide, setLoadingStudyGuide] = useState(false);
  const [isRegeneratingGuide, setIsRegeneratingGuide] = useState(false);
  const [studyGuideError, setStudyGuideError] = useState("");

  const loadSavedStudyGuides = async () => {
    try {
      const list = await api.assignments.listSavedStudyGuides();
      setSavedStudyGuides(list || []);
    } catch (err) {
      console.error("Failed to load saved study guides: ", err);
    }
  };

  const handleGenerateStudyGuide = async (assignmentId = null, forceRefresh = false) => {
    if (forceRefresh) {
      setIsRegeneratingGuide(true);
    } else {
      setLoadingStudyGuide(true);
    }
    setStudyGuideError("");
    try {
      const data = await api.assignments.getStudentStudyGuide(assignmentId, forceRefresh);
      setStudyGuideData(data);
      await loadSavedStudyGuides();
    } catch (err) {
      setStudyGuideError(err.message || "Failed to generate study guide.");
    } finally {
      setLoadingStudyGuide(false);
      setIsRegeneratingGuide(false);
    }
  };

  const handleOpenSavedGuide = async (guideId) => {
    setLoadingStudyGuide(true);
    setStudyGuideError("");
    try {
      const data = await api.assignments.getSavedStudyGuide(guideId);
      setStudyGuideData(data);
    } catch (err) {
      setStudyGuideError(err.message || "Failed to load saved study guide.");
    } finally {
      setLoadingStudyGuide(false);
    }
  };

  const handleDeleteSavedGuide = async (e, guideId) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to remove this saved study guide?")) return;
    try {
      await api.assignments.deleteSavedStudyGuide(guideId);
      setSavedStudyGuides((prev) => prev.filter((g) => g.id !== guideId));
      if (studyGuideData?.id === guideId) {
        setStudyGuideData(null);
      }
    } catch (err) {
      setStudyGuideError("Failed to delete study guide.");
    }
  };

  const handleLaunchBooster = async (boosterId) => {
    try {
      let target = vaultAssignments.find((a) => a.id === boosterId);
      if (!target) {
        const updatedList = await api.assignments.list();
        setVaultAssignments(updatedList || []);
        target = updatedList?.find((a) => a.id === boosterId);
      }
      if (target) {
        selectVaultAssignment(target);
        if (onChangeTab) onChangeTab("vault");
      }
    } catch (err) {
      console.error("Failed to launch booster assignment in self guided portal:", err);
    }
  };

  const loadAnalytics = async () => {
    try {
      const summary = await api.assignments.getStudentProgressSummary();
      setProgressSummary(summary);
    } catch (err) {
      console.error("Failed to load analytics: ", err);
    }
  };

  const loadVaultAssignments = async () => {
    try {
      const list = await api.assignments.list();
      setVaultAssignments(list);
      await loadAnalytics();
      await loadSavedStudyGuides();
    } catch (err) {
      console.error("Failed to load vault: ", err);
    }
  };

  useEffect(() => {
    loadVaultAssignments();
  }, []);

  const handleGenerateAI = async (e) => {
    e.preventDefault();
    if (!topic) {
      setError("Please enter a practice topic.");
      return;
    }
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const generated = await api.assignments.generate(
        topic,
        title || `${topic} Practice`,
        gradeLevel,
        difficulty,
        numQuestions,
        "INSTANT_SOCRATIC",
        "COACHING",
        questionType
      );
      setSuccess("AI Practice assignment generated successfully!");
      setTopic("");
      setTitle("");
      await loadVaultAssignments();
      setTimeout(() => {
        handleSelectPractice(generated);
        setSuccess("");
      }, 800);
    } catch (err) {
      setError(err.message || "Failed to generate AI practice assignment");
    } finally {
      setLoading(false);
    }
  };

  const handleUploadPDF = async (e) => {

    e.preventDefault();
    if (!title || !file) return;
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      await api.assignments.uploadPdf(title, file, "INSTANT_SOCRATIC", "COACHING", questionType);
      setSuccess("PDF uploaded successfully! Structured questions are being parsed in the background.");
      setTitle("");
      setFile(null);
      await loadVaultAssignments();
      setTimeout(() => {
        onChangeTab("vault");
        setSuccess("");
      }, 1500);
    } catch (err) {
      setError(err.message || "Failed to upload and parse PDF");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectPractice = async (assignment) => {
    setLoading(true);
    setError("");
    setSelectedAssignment(assignment);
    setCurrentIdx(0);
    setAnswers({});
    setSubmissions({});
    setActiveSubmissionId({});
    setConversations({});
    try {
      const details = await api.assignments.get(assignment.id);
      setQuestions(details.questions || []);

      const initialSubmissions = {};
      const initialSubmissionIds = {};
      const initialAnswers = {};
      if (details.submissions) {
        details.submissions.forEach((s) => {
          initialSubmissions[s.question_id] = s.is_correct ? "correct" : "incorrect";
          initialSubmissionIds[s.question_id] = s.id;
          initialAnswers[s.question_id] = s.submitted_answer;
        });
      }
      setSubmissions(initialSubmissions);
      setActiveSubmissionId(initialSubmissionIds);
      setAnswers(initialAnswers);
    } catch (err) {
      setError("Failed to load practice questions.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAttempt = async (qIdx) => {
    const question = questions[qIdx];
    const attempt = answers[question.id] || "";
    if (!attempt.trim()) return;

    setError("");
    try {
      const res = await api.assignments.submit(selectedAssignment.id, question.id, attempt);
      if (res.is_correct) {
        setSubmissions((prev) => ({ ...prev, [question.id]: "correct" }));
        setActiveSubmissionId((prev) => ({ ...prev, [question.id]: res.id }));
      } else {
        setSubmissions((prev) => ({ ...prev, [question.id]: "incorrect" }));
        setActiveSubmissionId((prev) => ({ ...prev, [question.id]: res.id }));
      }
    } catch (err) {
      setError("Failed to grade attempt. Please retry.");
    }
  };

  const activeQuestion = questions[currentIdx];
  const progress = questions.length
    ? Math.round((Object.keys(submissions).length / questions.length) * 100)
    : 0;

  if (tab === "trainer" || tab === "feynman") {
    return (
      <div className="space-y-6">
        <TrainerHub onNavigateToPractice={() => onChangeTab && onChangeTab("vault")} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {!selectedAssignment ? (
        <>
          <div>
            <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
              Self-Guided Practice
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Upload your own homework worksheets and get instant Socratic AI tutoring on any mistakes.
            </p>
          </div>

          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl p-3">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-xl p-3">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {tab === "upload" && (
            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-slate-900">Scaffold Practice Session</h2>
                
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => setCreateMode("AI")}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-md transition-all ${
                      createMode === "AI"
                        ? "bg-white text-indigo-600 shadow-xs font-semibold"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-indigo-500" /> AI Generator
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateMode("PDF")}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-md transition-all ${
                      createMode === "PDF"
                        ? "bg-white text-indigo-600 shadow-xs font-semibold"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <FileUp className="w-3.5 h-3.5 text-indigo-500" /> PDF Upload
                  </button>
                </div>
              </div>

              {createMode === "AI" ? (
                <form onSubmit={handleGenerateAI} className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-500 mb-1.5 block">Practice Topic / Subject</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Calculus Derivatives, Organic Chemistry Nomenclature, World War 2 Causes"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-slate-500 mb-1 block">Level</label>
                      <select
                        value={gradeLevel}
                        onChange={(e) => setGradeLevel(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-indigo-500"
                      >
                        <option value="Middle School">Middle School</option>
                        <option value="High School">High School</option>
                        <option value="AP/IB Level">AP / IB Level</option>
                        <option value="College/University">College / University</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-500 mb-1 block">Difficulty</label>
                      <select
                        value={difficulty}
                        onChange={(e) => setDifficulty(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-indigo-500"
                      >
                        <option value="Easy">Easy</option>
                        <option value="Medium">Medium</option>
                        <option value="Hard">Hard</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-500 mb-1 block">Questions ({numQuestions})</label>
                      <input
                        type="range"
                        min="1"
                        max="10"
                        value={numQuestions}
                        onChange={(e) => setNumQuestions(e.target.value)}
                        className="w-full h-2 bg-indigo-200 rounded-lg appearance-none cursor-pointer accent-indigo-600 mt-2"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <PrimaryButton type="submit" disabled={loading || !topic}>
                      {loading ? "Generating Practice..." : "Generate AI Practice Set"}
                    </PrimaryButton>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleUploadPDF} className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-500 mb-1.5 block">Session Title</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Physics Gravity Worksheet"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-500 mb-1.5 block">Upload Worksheet PDF</label>
                    <div
                      onClick={() => fileRef.current?.click()}
                      className="border-2 border-dashed border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/10 rounded-xl py-8 flex flex-col items-center justify-center cursor-pointer transition-all duration-200"
                    >
                      <input
                        ref={fileRef}
                        type="file"
                        accept=".pdf"
                        className="hidden"
                        onChange={(e) => setFile(e.target.files?.[0] || null)}
                      />
                      <FileUp className="h-8 w-8 text-indigo-500 mb-2" />
                      <span className="text-xs font-medium text-slate-600">
                        {file ? file.name : "Select worksheet PDF to extract questions"}
                      </span>
                      <span className="text-[10px] text-slate-400 mt-1">PDF up to 20MB</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-500 mb-1.5 block">Question Extraction Mode</label>
                    <select
                      value={questionType}
                      onChange={(e) => setQuestionType(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 font-medium text-slate-700"
                    >
                      <option value="AUTO">Auto-Detect Type</option>
                      <option value="OPEN_ENDED">Open-Ended Only</option>
                      <option value="MULTIPLE_CHOICE">Multiple Choice Only</option>
                    </select>
                  </div>

                  <div className="flex justify-end pt-2">
                    <PrimaryButton type="submit" disabled={loading || !title || !file}>
                      {loading ? "Parsing worksheet..." : "Upload & Parse"}
                    </PrimaryButton>
                  </div>
                </form>
              )}
            </Card>
          )}


          {tab === "vault" && (
            <Card className="p-0 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50">
                <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide">My Worksheet Vault</span>
              </div>
              <div className="divide-y divide-slate-100">
                {vaultAssignments.length === 0 ? (
                  <p className="text-center py-8 text-xs text-slate-400">Your practice vault is empty. Upload a PDF to begin!</p>
                ) : (
                  vaultAssignments.map((a) => (
                    <div
                      key={a.id}
                      onClick={() => handleSelectPractice(a)}
                      className="p-5 hover:bg-slate-50/50 cursor-pointer flex items-center justify-between transition-all duration-200"
                    >
                      <div>
                        <span className="text-sm font-semibold text-slate-800 block">{a.title}</span>
                        <span className="text-[10px] font-mono text-slate-400">{a.id}</span>
                      </div>
                      <PrimaryButton>Practice</PrimaryButton>
                    </div>
                  ))
                )}
              </div>
            </Card>
          )}
        </>
      ) : (
        <>
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <div>
              <button
                onClick={() => {
                  setSelectedAssignment(null);
                  loadVaultAssignments();
                }}
                className="text-xs text-indigo-600 hover:text-indigo-800 font-medium flex items-center gap-1 mb-2"
              >
                <ArrowLeft className="h-3 w-3" /> Back to Vault
              </button>
              <h1 className="text-lg font-semibold text-slate-900">{selectedAssignment.title}</h1>
            </div>

            <div className="w-48">
              <div className="flex justify-between items-center text-xs text-slate-500 mb-1 font-medium">
                <span>Progress</span>
                <span>{progress}%</span>
              </div>
              <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 rounded-full transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl p-3">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {questions.length === 0 ? (
            <Card className="p-6 text-center text-slate-400 text-sm border border-dashed border-slate-200 bg-slate-50/50">
              Auto-extracting questions from your PDF. Please refresh in a moment...
              <SecondaryButton onClick={() => handleSelectPractice(selectedAssignment)} className="mx-auto mt-4 text-xs">
                Check status
              </SecondaryButton>
            </Card>
          ) : (
            activeQuestion && (
              <div className={`grid grid-cols-1 ${showPlayground ? "lg:grid-cols-12" : "max-w-3xl mx-auto"} gap-6 transition-all duration-300`}>
                {/* Question Left Pane */}
                <div className={`${showPlayground ? "lg:col-span-7" : "w-full"} space-y-4`}>
                  <Card className="p-4 sm:p-6">
                    {/* Quick Question Jump Strip */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-2.5 mb-3.5 border-b border-slate-100 no-scrollbar">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1">
                        Jump To:
                      </span>
                      {questions.map((q, idx) => {
                        const st = submissions[q.id];
                        const isCurrent = idx === currentIdx;
                        return (
                          <button
                            key={q.id}
                            type="button"
                            onClick={() => setCurrentIdx(idx)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold shrink-0 transition-all flex items-center gap-1 cursor-pointer ${
                              isCurrent
                                ? "bg-indigo-600 text-white shadow-xs scale-105"
                                : st === "correct"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                                : st === "incorrect"
                                ? "bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100"
                                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                            }`}
                            title={`Jump to Question ${idx + 1}`}
                          >
                            <span>Q{idx + 1}</span>
                            {st === "correct" && <CheckCircle2 className="h-3 w-3" />}
                            {st === "incorrect" && <MessageCircle className="h-3 w-3" />}
                            {q.is_study_guide_self_check && !st && <Sparkles className="h-2.5 w-2.5 text-amber-500" />}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-4">
                      <Pill tone={activeQuestion.is_study_guide_self_check ? "amber" : "indigo"}>
                        {activeQuestion.is_study_guide_self_check ? "✨ Self-Check" : "Question"} {currentIdx + 1} of {questions.length}
                      </Pill>
                      
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <button
                          onClick={() => setShowScratchpad(!showScratchpad)}
                          className={`text-xs font-semibold px-2.5 sm:px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-all duration-200 ${
                            showScratchpad
                              ? "bg-blue-50 border-blue-200 text-blue-700 shadow-sm"
                              : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                          <span>{showScratchpad ? "Hide Scratchpad" : "Digital Scratchpad"}</span>
                        </button>

                        <button
                          onClick={() => setShowPlayground(!showPlayground)}
                          className={`text-xs font-semibold px-2.5 sm:px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-all duration-200 ${
                            showPlayground
                              ? "bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm"
                              : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          <Terminal className="h-3.5 w-3.5" />
                          <span>{showPlayground ? "Close Sandbox" : "Code Sandbox"}</span>
                        </button>

                        {submissions[activeQuestion.id] === "correct" && (
                          <Pill tone="green">
                            <CheckCircle2 className="h-3 w-3" /> Correct
                          </Pill>
                        )}
                        {submissions[activeQuestion.id] === "incorrect" && !activeSubmissionId[activeQuestion.id] && (
                          <Pill tone="red">
                            <XCircle className="h-3 w-3" /> Needs attention
                          </Pill>
                        )}
                      </div>
                    </div>

                    {/* AI Self-Check Question Branding */}
                    {activeQuestion.is_study_guide_self_check && (
                      <div className="mb-4 p-3.5 bg-linear-to-r from-amber-50/90 via-indigo-50/60 to-purple-50/70 border border-amber-200/90 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                        <div className="flex items-start gap-2.5">
                          <div className="h-7 w-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                            <Sparkles className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-xs text-amber-950">✨ AI Self-Check Practice (From Study Guide)</span>
                            </div>
                            <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                              Targeted booster problem synthesized from your mistake journal to test retention. You may solve or skip.
                            </p>
                          </div>
                        </div>
                        <Pill tone="amber">Optional Booster</Pill>
                      </div>
                    )}

                    {/* Digital Scratchpad Canvas */}
                    <ScratchpadCanvas
                      isOpen={showScratchpad}
                      onClose={() => setShowScratchpad(false)}
                      onInsertAnswer={(val) =>
                        setAnswers((a) => ({ ...a, [activeQuestion.id]: val }))
                      }
                    />

                    <p className="text-sm sm:text-base font-semibold text-slate-800 mb-5 leading-relaxed">{activeQuestion.question_text}</p>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        value={answers[activeQuestion.id] || ""}
                        onChange={(e) =>
                          setAnswers((a) => ({ ...a, [activeQuestion.id]: e.target.value }))
                        }
                        disabled={!!submissions[activeQuestion.id]}
                        placeholder="Type your answer..."
                        className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 transition-all duration-200 disabled:bg-slate-50"
                      />
                      {!submissions[activeQuestion.id] && (
                        <PrimaryButton onClick={() => handleSubmitAttempt(currentIdx)} className="w-full sm:w-auto">
                          Submit Answer
                        </PrimaryButton>
                      )}
                    </div>

                    {!submissions[activeQuestion.id] && (
                      <MathToolbar
                        currentInput={answers[activeQuestion.id] || ""}
                        onInsertSymbol={(sym) =>
                          setAnswers((a) => ({ ...a, [activeQuestion.id]: (a[activeQuestion.id] || "") + sym }))
                        }
                      />
                    )}

                    {submissions[activeQuestion.id] === "incorrect" && activeSubmissionId[activeQuestion.id] && (
                      <SocraticChat
                        submissionId={activeSubmissionId[activeQuestion.id]}
                        onCorrectAttempt={() => {
                          setSubmissions((prev) => ({ ...prev, [activeQuestion.id]: "correct" }));
                        }}
                      />
                    )}

                    {submissions[activeQuestion.id] === "correct" && activeSubmissionId[activeQuestion.id] && (
                      <div className="mt-3">
                        <button
                          onClick={() => setConversations(prev => ({ ...prev, [activeQuestion.id]: !prev[activeQuestion.id] }))}
                          className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 bg-indigo-50 hover:bg-indigo-100/80 px-3 py-1.5 rounded-lg transition-all"
                        >
                          {conversations[activeQuestion.id] ? "💬 Hide Conversation" : "💬 Converse with AI Tutor"}
                        </button>
                        {conversations[activeQuestion.id] && (
                          <SocraticChat
                            submissionId={activeSubmissionId[activeQuestion.id]}
                            onCorrectAttempt={() => {
                              setSubmissions((prev) => ({ ...prev, [activeQuestion.id]: "correct" }));
                            }}
                          />
                        )}
                      </div>
                    )}
                  </Card>

                  <div className="flex justify-between items-center mt-4 gap-3">
                    <SecondaryButton
                      onClick={() => setCurrentIdx((c) => Math.max(0, c - 1))}
                      disabled={currentIdx === 0}
                      className="flex-1 sm:flex-initial"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" /> Previous
                    </SecondaryButton>
                    <SecondaryButton
                      onClick={() =>
                        setCurrentIdx((c) => Math.min(questions.length - 1, c + 1))
                      }
                      disabled={currentIdx === questions.length - 1}
                      className="flex-1 sm:flex-initial"
                    >
                      Next <ArrowRight className="h-3.5 w-3.5" />
                    </SecondaryButton>
                  </div>
                </div>

                {/* Code Playground Right Pane */}
                {showPlayground && (
                  <div className="lg:col-span-5 h-[580px] lg:sticky lg:top-24">
                    <CodePlayground
                      onClose={() => setShowPlayground(false)}
                      onInsertAnswer={(text) => {
                        setAnswers((a) => ({ ...a, [activeQuestion.id]: text }));
                      }}
                    />
                  </div>
                )}
              </div>
            )
          )
        }
        </>
      )}
      {tab === "analytics" && (
            <div className="space-y-6">
              {/* Personalized Study Guide & Formula Vault Banner */}
              <div className="bg-linear-to-r from-indigo-900 via-indigo-800 to-blue-900 text-white rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-5 w-5 text-amber-300" />
                    <h3 className="font-bold text-base text-white">Smart Mistake Journal & Formula Vault</h3>
                  </div>
                  <p className="text-xs text-indigo-200 max-w-xl">
                    Generate an individual AI study guide compiling your struggle points, error diagnoses, and key mathematical formulas.
                  </p>
                </div>
                <PrimaryButton
                  onClick={() => handleGenerateStudyGuide(selectedAssignment?.id || null)}
                  disabled={loadingStudyGuide}
                  className="bg-amber-400 hover:bg-amber-500 text-slate-950 font-bold text-xs shrink-0 flex items-center gap-1.5 shadow-sm"
                >
                  <Sparkles className="h-4 w-4" />
                  {loadingStudyGuide ? "Generating AI Guide..." : "Generate My Study Guide"}
                </PrimaryButton>
              </div>

              {studyGuideError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{studyGuideError}</span>
                </div>
              )}

              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-xl font-semibold text-slate-900 tracking-tight flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-indigo-600" /> Personal Learning Analytics
                  </h1>
                  <p className="text-xs text-slate-500 mt-1">
                    Track your self-guided practice progress, accuracy, and Socratic tutoring history.
                  </p>
                </div>
              </div>

              {/* Overview Stat Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="p-4 bg-indigo-50/50 border border-indigo-100">
                  <span className="text-xs font-bold text-indigo-700 uppercase tracking-wider block">Overall Completion Rate</span>
                  <span className="text-2xl font-bold text-slate-800 mt-2 block">
                    {analytics?.overall_progress || 0}%
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    {analytics?.submitted_questions || 0} of {analytics?.total_questions || 0} extracted questions solved
                  </span>
                </Card>
                <Card className="p-4 bg-emerald-50/50 border border-emerald-100">
                  <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider block">First-Attempt Accuracy</span>
                  <span className="text-2xl font-bold text-slate-800 mt-2 block">
                    {analytics?.overall_accuracy || 0}%
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    {analytics?.correct_questions || 0} questions correct on first try
                  </span>
                </Card>
                <Card className="p-4 bg-amber-50/50 border border-amber-100">
                  <span className="text-xs font-bold text-amber-700 uppercase tracking-wider block">Worksheets Completed</span>
                  <span className="text-2xl font-bold text-slate-800 mt-2 block">
                    {analytics?.completed_assignments || 0} / {analytics?.total_assignments || 0}
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1 block">PDF Worksheets in your vault</span>
                </Card>
              </div>

              {/* Worksheets Breakdown Table */}
              <Card className="p-5">
                <h3 className="font-semibold text-slate-900 text-sm mb-4">Self-Guided Worksheets Breakdown</h3>
                
                {!analytics?.assignment_summaries?.length ? (
                  <p className="text-center py-8 text-xs text-slate-400">No uploaded worksheets found in your practice vault.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase tracking-wider">
                          <th className="pb-2.5">Worksheet Title</th>
                          <th className="pb-2.5">Progress</th>
                          <th className="pb-2.5">Accuracy</th>
                          <th className="pb-2.5">Status</th>
                          <th className="pb-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium">
                        {analytics.assignment_summaries.map((a) => {
                          const existingGuide = savedStudyGuides.find(g => g.assignment_id === a.assignment_id);
                          return (
                          <tr key={a.assignment_id} className="hover:bg-slate-50/50">
                            <td className="py-3 text-slate-800 font-semibold">{a.title}</td>
                            <td className="py-3">
                              <div className="flex items-center gap-2">
                                <div className="w-20 bg-slate-100 h-1.5 rounded-full overflow-hidden shrink-0">
                                  <div className="bg-indigo-600 h-full rounded-full" style={{ width: `${a.progress_percentage}%` }} />
                                </div>
                                <span className="text-[11px] text-slate-600">{a.submitted_questions}/{a.total_questions} ({a.progress_percentage}%)</span>
                              </div>
                            </td>
                            <td className="py-3">
                              <Pill tone={a.accuracy_percentage >= 70 ? "green" : a.accuracy_percentage >= 40 ? "amber" : "slate"}>
                                {a.accuracy_percentage}%
                              </Pill>
                            </td>
                            <td className="py-3">
                              <Pill tone={a.status === "Completed" ? "green" : a.status === "In Progress" ? "indigo" : "slate"}>
                                {a.status}
                              </Pill>
                            </td>
                            <td className="py-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {existingGuide ? (
                                  <SecondaryButton
                                    onClick={() => handleOpenSavedGuide(existingGuide.id)}
                                    disabled={loadingStudyGuide}
                                    className="px-2 py-1 text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                                    title="View saved study guide"
                                  >
                                    <CheckCircle2 className="h-3 w-3 mr-1 text-emerald-600" /> Saved Guide
                                  </SecondaryButton>
                                ) : (
                                  <SecondaryButton
                                    onClick={() => handleGenerateStudyGuide(a.assignment_id)}
                                    disabled={loadingStudyGuide}
                                    className="px-2 py-1 text-[10px]"
                                    title="Generate Study Guide for this worksheet"
                                  >
                                    <BookOpen className="h-3 w-3 mr-1 text-indigo-600" /> Guide
                                  </SecondaryButton>
                                )}
                                <PrimaryButton
                                  onClick={() => {
                                    const targetWorksheet = vaultAssignments.find(item => item.id === a.assignment_id);
                                    if (targetWorksheet) selectVaultAssignment(targetWorksheet);
                                    if (onChangeTab) onChangeTab("vault");
                                  }}
                                  className="px-2.5 py-1 text-[10px]"
                                >
                                  {a.status === "Completed" ? "Review" : a.status === "In Progress" ? "Resume" : "Start"}
                                </PrimaryButton>
                              </div>
                            </td>
                          </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              {/* Saved Study Guides Vault */}
              {savedStudyGuides.length > 0 && (
                <Card className="p-5 border border-indigo-100 bg-linear-to-b from-white to-indigo-50/20">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className="h-7 w-7 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                        <History className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-slate-900 text-sm">Saved Study Guides Vault</h3>
                        <p className="text-[11px] text-slate-500">Access and export previously generated mistake journals and formula sheets</p>
                      </div>
                    </div>
                    <Pill tone="indigo">{savedStudyGuides.length} Saved</Pill>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                    {savedStudyGuides.map((g) => (
                      <div
                        key={g.id}
                        onClick={() => handleOpenSavedGuide(g.id)}
                        className="bg-white border border-slate-200 rounded-xl p-3.5 hover:border-indigo-400 hover:shadow-xs transition-all cursor-pointer flex items-center justify-between gap-3 group"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-1.5">
                            <BookOpen className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                            <span className="font-semibold text-slate-800 text-xs truncate group-hover:text-indigo-600 transition-colors">
                              {g.title}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-slate-400">
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {new Date(g.updated_at).toLocaleDateString()}
                            </span>
                            <span>•</span>
                            <span>{g.total_reviewed_questions || 0} questions</span>
                            {g.assignment_title && (
                              <>
                                <span>•</span>
                                <span className="text-slate-600 truncate max-w-[120px]">{g.assignment_title}</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {g.booster_assignment_id && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleLaunchBooster(g.booster_assignment_id);
                              }}
                              className="bg-indigo-50 text-indigo-700 hover:bg-indigo-100 px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                              title="Start interactive booster practice"
                            >
                              <Sparkles className="h-3 w-3 text-amber-500" /> Booster
                            </button>
                          )}
                          <span className="text-[11px] font-semibold text-indigo-600 group-hover:translate-x-0.5 transition-transform">
                            Open &rarr;
                          </span>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteSavedGuide(e, g.id)}
                            className="text-slate-300 hover:text-red-500 p-1.5 rounded-lg hover:bg-red-50 transition-colors ml-1 cursor-pointer"
                            title="Delete saved study guide"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}

      {/* Personalized Study Guide & Formula Vault Modal */}
      {studyGuideData && (
        <StudyGuideModal
          guide={studyGuideData}
          onClose={() => setStudyGuideData(null)}
          onRegenerate={(assignmentId) => handleGenerateStudyGuide(assignmentId, true)}
          onLaunchBooster={handleLaunchBooster}
          isRegenerating={isRegeneratingGuide}
        />
      )}
    </div>
  );
};
