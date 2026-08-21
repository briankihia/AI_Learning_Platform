import React, { useState, useEffect, useRef } from "react";
import {
  FileText,
  ListChecks,
  Sparkles,
  Send,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  ArrowRight,
  MessageCircle,
  AlertCircle,
  Terminal,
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
      // Map API history roles to chat roles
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

    // Append user message immediately
    const userMsg = { role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);

    try {
      // Append an empty assistant message to populate during streaming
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
          // Reload fully from backend to synchronize
          await loadChatState();
        }
      );
    } catch (err) {
      setError("Failed to connect to Socratic Tutor. Please retry.");
      setLoading(false);
    }
  };

  return (
    <div className="mt-4 rounded-2xl border border-indigo-100 bg-indigo-50/30 p-4 shadow-sm">
      <div className="flex items-center gap-2 mb-3">
        <div className="h-6 w-6 rounded-full bg-indigo-600 flex items-center justify-center">
          <Sparkles className="h-3.5 w-3.5 text-white" />
        </div>
        <span className="text-xs font-bold text-indigo-700 uppercase tracking-wider">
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
        <div className="text-xs text-red-600 bg-red-50 border border-red-200 p-2.5 rounded-xl mb-3 flex items-center gap-1.5">
          <AlertCircle className="h-3.5 w-3.5" /> {error}
        </div>
      )}

      <div className="space-y-3 mb-3 max-h-72 overflow-y-auto pr-1">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                m.role === "user"
                  ? "bg-indigo-600 text-white rounded-br-xs"
                  : m.role === "teacher"
                  ? "bg-amber-50 border-2 border-amber-300 text-amber-950 rounded-bl-xs shadow-sm"
                  : "bg-white border border-slate-200 text-slate-700 rounded-bl-xs shadow-xs"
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
            placeholder={loading ? "Tutor is streaming guidance..." : "Type your reasoning or answer correction..."}
            className="flex-1 rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 transition-all duration-200 text-slate-900 placeholder:text-slate-400"
          />
          <button
            onClick={() => handleSend(input)}
            disabled={loading || !input.trim()}
            className="rounded-xl bg-indigo-600 text-white p-2.5 hover:bg-indigo-700 transition-all duration-200 disabled:opacity-50 cursor-pointer"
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

export const StudentPortal = ({ tab, onChangeTab }) => {

  
  // Assignment selection
  const [assignments, setAssignments] = useState([]);
  const [activeAssignment, setActiveAssignment] = useState(null);
  const [questions, setQuestions] = useState([]);
  
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [submissions, setSubmissions] = useState({}); // Stores submission response status: "correct" | "incorrect" | submission ID
  const [activeSubmissionId, setActiveSubmissionId] = useState({}); // Maps questionId -> submissionId
  const [conversations, setConversations] = useState({}); // Maps questionId -> boolean (chat display for correct answers)
  
  const [progressSummary, setProgressSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPlayground, setShowPlayground] = useState(false);
  const [showScratchpad, setShowScratchpad] = useState(false);


  const loadProgressSummary = async () => {
    try {
      const summary = await api.assignments.getStudentProgressSummary();
      setProgressSummary(summary);
    } catch (err) {
      console.error("Failed to load student progress summary", err);
    }
  };

  const loadAssignments = async () => {
    setLoading(true);
    try {
      const list = await api.assignments.list();
      setAssignments(list);
      await loadProgressSummary();
    } catch (err) {
      setError("Failed to load school assignments.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAssignments();
  }, []);

  const selectAssignment = async (assignment) => {
    setLoading(true);
    setError("");
    setActiveAssignment(assignment);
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
      setError("Failed to load assignment details.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAnswer = async (qIdx) => {
    const question = questions[qIdx];
    const attempt = answers[question.id] || "";
    if (!attempt.trim()) return;

    setError("");
    try {
      const res = await api.assignments.submit(activeAssignment.id, question.id, attempt);
      
      if (res.is_correct) {
        setSubmissions((prev) => ({ ...prev, [question.id]: "correct" }));
        setActiveSubmissionId((prev) => ({ ...prev, [question.id]: res.id }));
      } else {
        setSubmissions((prev) => ({ ...prev, [question.id]: "incorrect" }));
        setActiveSubmissionId((prev) => ({ ...prev, [question.id]: res.id }));
      }
    } catch (err) {
      setError("Error submitting answer. Please retry.");
    }
  };

  const activeQuestion = questions[currentIdx];
  const progress = questions.length
    ? Math.round((Object.keys(submissions).length / questions.length) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {!activeAssignment ? (
        <div className="max-w-2xl mx-auto space-y-4">
          <div className="text-center py-6">
            <h1 className="text-xl font-semibold text-slate-900">Your Active Classroom Assignments</h1>
            <p className="text-sm text-slate-500 mt-1">Select an assignment to begin your guided Socratic practice.</p>
          </div>
          
          <Card className="p-0 overflow-hidden divide-y divide-slate-100">
            {loading ? (
              <p className="text-center py-8 text-sm text-slate-400">Loading assignments...</p>
            ) : assignments.length === 0 ? (
              <p className="text-center py-8 text-sm text-slate-400">No published assignments in your workspace.</p>
            ) : (
              assignments.map((a) => (
                <div
                  key={a.id}
                  onClick={() => selectAssignment(a)}
                  className="p-5 hover:bg-slate-50/50 cursor-pointer flex items-center justify-between transition-all duration-200"
                >
                  <div>
                    <h3 className="font-semibold text-slate-800 text-sm">{a.title}</h3>
                    <p className="text-xs text-slate-400 mt-1">Mode: {a.feedback_mode === "INSTANT_SOCRATIC" ? "Socratic AI Coaching" : "Graded Quiz"}</p>
                  </div>
                  <PrimaryButton>Start Practice</PrimaryButton>
                </div>
              ))
            )}
          </Card>
        </div>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 pb-4 gap-3">
            <div>
              <button
                onClick={() => setActiveAssignment(null)}
                className="text-xs text-indigo-600 hover:text-indigo-800 font-medium flex items-center gap-1 mb-1.5"
              >
                <ArrowLeft className="h-3 w-3" /> Back to Assignment List
              </button>
              <h1 className="text-base sm:text-lg font-semibold text-slate-900">{activeAssignment.title}</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Active practice · {questions.length} questions
              </p>
            </div>
            
            <div className="w-full sm:w-48">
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

          {tab === "assignment" && questions.length > 0 && activeQuestion && (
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
                          <XCircle className="h-3 w-3" /> Retry Attempt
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
                      placeholder="Type your final correct answer..."
                      className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300 transition-all duration-200 disabled:bg-slate-50"
                    />
                    {!submissions[activeQuestion.id] && (
                      <PrimaryButton onClick={() => handleSubmitAnswer(currentIdx)} className="w-full sm:w-auto">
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
          )}

          {tab === "progress" && (
            <div className="space-y-6">
              {/* Top Overview Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="p-4 bg-indigo-50/50 border border-indigo-100">
                  <span className="text-xs font-bold text-indigo-700 uppercase tracking-wider block">Overall Completion Rate</span>
                  <span className="text-2xl font-bold text-slate-800 mt-2 block">
                    {progressSummary?.overall_progress || 0}%
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    {progressSummary?.submitted_questions || 0} of {progressSummary?.total_questions || 0} questions attempted
                  </span>
                </Card>
                <Card className="p-4 bg-emerald-50/50 border border-emerald-100">
                  <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider block">Overall Accuracy Rate</span>
                  <span className="text-2xl font-bold text-slate-800 mt-2 block">
                    {progressSummary?.overall_accuracy || 0}%
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    {progressSummary?.correct_questions || 0} questions correct on first try
                  </span>
                </Card>
                <Card className="p-4 bg-amber-50/50 border border-amber-100">
                  <span className="text-xs font-bold text-amber-700 uppercase tracking-wider block">Worksheets Completed</span>
                  <span className="text-2xl font-bold text-slate-800 mt-2 block">
                    {progressSummary?.completed_assignments || 0} / {progressSummary?.total_assignments || 0}
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1 block">Finished classroom assignments</span>
                </Card>
              </div>

              {/* Worksheets Progress Summary Table */}
              <Card className="p-5">
                <h3 className="font-semibold text-slate-900 text-sm mb-4">Worksheet Progress & Performance Breakdown</h3>
                
                {!progressSummary?.assignment_summaries?.length ? (
                  <p className="text-center py-8 text-xs text-slate-400">No assigned worksheets found in your workspace.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase tracking-wider">
                          <th className="pb-2.5">Assignment Title</th>
                          <th className="pb-2.5">Progress</th>
                          <th className="pb-2.5">Accuracy</th>
                          <th className="pb-2.5">Status</th>
                          <th className="pb-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium">
                        {progressSummary.assignment_summaries.map((a) => (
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
                                  const fullAssignment = assignments.find(item => item.id === a.assignment_id);
                                  if (fullAssignment) selectAssignment(fullAssignment);
                                  if (onChangeTab) onChangeTab("assignment");
                                }}
                                className="px-2.5 py-1 text-[10px]"
                              >
                                {a.status === "Completed" ? "Review Practice" : a.status === "In Progress" ? "Continue Practice" : "Start Practice"}
                              </PrimaryButton>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              {/* Active Assignment Question-by-Question Checklist (if selected) */}
              {activeAssignment && questions.length > 0 && (
                <Card className="p-0 overflow-hidden border border-indigo-100">
                  <div className="px-6 pt-5 pb-4 border-b border-slate-100 bg-indigo-50/20 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider block">Question Checklist</span>
                      <h2 className="font-semibold text-slate-900 text-sm">{activeAssignment.title}</h2>
                    </div>
                    <Pill tone="indigo">{questions.length} Questions</Pill>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {questions.map((question, idx) => {
                      const status = submissions[question.id];
                      return (
                        <div
                          key={question.id}
                          className="px-6 py-4 flex items-center justify-between gap-4"
                        >
                          <div className="min-w-0">
                            <p className="text-[10px] font-semibold text-slate-400 mb-0.5">
                              QUESTION {idx + 1}
                            </p>
                            <p className="text-sm font-medium text-slate-700 truncate">
                              {question.question_text}
                            </p>
                          </div>
                          {status === "correct" && (
                            <Pill tone="green">
                              <CheckCircle2 className="h-3 w-3" /> Correct
                            </Pill>
                          )}
                          {status === "incorrect" && (
                            <Pill tone="amber">
                              <MessageCircle className="h-3 w-3" /> Socratic Session Active
                            </Pill>
                          )}
                          {!status && <Pill tone="slate">Not attempted</Pill>}
                        </div>
                      );
                    })}
                  </div>
                </Card>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
