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
  Edit2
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


  const loadAnalytics = async () => {
    try {
      const summary = await api.assignments.getStudentProgressSummary();
      setAnalytics(summary);
    } catch (err) {
      console.error("Failed to load analytics: ", err);
    }
  };

  const loadVaultAssignments = async () => {
    try {
      const list = await api.assignments.list();
      setVaultAssignments(list);
      await loadAnalytics();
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
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-4">
                      <Pill tone="indigo">Question {currentIdx + 1} of {questions.length}</Pill>
                      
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
                        {analytics.assignment_summaries.map((a) => (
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
                              <PrimaryButton
                                onClick={() => {
                                  const targetWorksheet = vaultAssignments.find(item => item.id === a.assignment_id);
                                  if (targetWorksheet) selectVaultAssignment(targetWorksheet);
                                  if (onChangeTab) onChangeTab("vault");
                                }}
                                className="px-2.5 py-1 text-[10px]"
                              >
                                {a.status === "Completed" ? "Review Practice" : a.status === "In Progress" ? "Resume Practice" : "Start Practice"}
                              </PrimaryButton>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </div>
          )}
    </div>
  );
};
