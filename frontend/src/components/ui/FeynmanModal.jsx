import React, { useState, useRef, useEffect } from "react";
import {
  Sparkles,
  Send,
  X,
  Award,
  BookOpen,
  GraduationCap,
  CheckCircle2,
  HelpCircle,
  TrendingUp,
  BrainCircuit,
  MessageSquare
} from "lucide-react";
import { Card } from "./Card";
import { PrimaryButton, SecondaryButton } from "./Button";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { api } from "../../services/api";

const PRESET_TOPICS = [
  "Quadratic Roots & Factoring",
  "The Pythagorean Theorem",
  "Limits and Continuity",
  "Newton''s Laws of Motion",
  "The Chain Rule in Calculus",
  "Probability and Independent Events"
];

const STUDENT_PERSONAS = [
  {
    key: "Curious Beginner",
    name: "Alex (Curious Beginner)",
    desc: "Asks about foundational intuition without jargon.",
    avatar: "🌱"
  },
  {
    key: "Confused Classmate",
    name: "Jordan (Confused Classmate)",
    desc: "Stuck on why standard formula shortcuts work.",
    avatar: "🤔"
  },
  {
    key: "Skeptical Peer",
    name: "Sam (Skeptical Peer)",
    desc: "Demands to know why this concept matters in real life.",
    avatar: "⚡"
  }
];

export function FeynmanModal({ isOpen, onClose, initialTopic = "", onSessionCompleted }) {
  const [stage, setStage] = useState("setup"); // 'setup' | 'chat'
  const [topic, setTopic] = useState(initialTopic || PRESET_TOPICS[0]);
  const [persona, setPersona] = useState(STUDENT_PERSONAS[0].key);
  const [loading, setLoading] = useState(false);
  const [sessionData, setSessionData] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState("");
  const [error, setError] = useState("");
  const chatBottomRef = useRef(null);

  useEffect(() => {
    if (initialTopic) {
      setTopic(initialTopic);
    }
  }, [initialTopic]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (!isOpen) return null;

  const handleStartSession = async () => {
    if (!topic.trim()) return;
    setLoading(true);
    setError("");
    try {
      const res = await api.trainer.startFeynman(topic, persona);
      setSessionData(res);
      setMessages(res.chat_history || []);
      setStage("chat");
    } catch (err) {
      setError(err.message || "Failed to start Feynman session.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async (e) => {
    e?.preventDefault();
    if (!inputMessage.trim() || loading || !sessionData) return;

    const userText = inputMessage.trim();
    setInputMessage("");
    setError("");

    // Optimistically append learner message
    const updated = [...messages, { role: "user", content: userText }];
    setMessages(updated);
    setLoading(true);

    try {
      const res = await api.trainer.chatFeynman(sessionData.id, userText);
      setSessionData(res.session);
      setMessages(res.session.chat_history || []);
      if (res.is_completed && onSessionCompleted) {
        onSessionCompleted(res);
      }
    } catch (err) {
      setError(err.message || "Failed to send explanation.");
    } finally {
      setLoading(false);
    }
  };

  const resetSession = () => {
    setStage("setup");
    setSessionData(null);
    setMessages([]);
    setInputMessage("");
    setError("");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-scale-up">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-white/15 flex items-center justify-center backdrop-blur-xs shadow-inner">
              <BrainCircuit className="h-5 w-5 text-yellow-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base sm:text-lg">Teach the AI (Feynman Arena)</h3>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-yellow-400/20 text-yellow-200 border border-yellow-300/30">
                  +75 XP
                </span>
              </div>
              <p className="text-xs text-indigo-100">
                True mastery means explaining complex ideas so simply that anyone can understand.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {error && (
            <div className="mb-4 p-3 bg-red-50 text-red-700 text-xs rounded-xl border border-red-200 flex items-center gap-2">
              <span className="font-semibold">Note:</span> {error}
            </div>
          )}

          {stage === "setup" ? (
            <div className="space-y-5">
              {/* Concept Topic Selection */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  1. What concept do you want to teach today?
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
                  {PRESET_TOPICS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTopic(t)}
                      className={`p-2.5 rounded-xl text-left text-xs font-medium border transition-all cursor-pointer ${
                        topic === t
                          ? "bg-indigo-50 border-indigo-500 text-indigo-900 shadow-xs"
                          : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Or enter a custom topic (e.g. Matrix Multiplication)..."
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                />
              </div>

              {/* Student Persona Selection */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  2. Choose your student persona
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {STUDENT_PERSONAS.map((p) => (
                    <div
                      key={p.key}
                      onClick={() => setPersona(p.key)}
                      className={`p-3 rounded-2xl border text-center cursor-pointer transition-all ${
                        persona === p.key
                          ? "bg-indigo-50/60 border-indigo-500 ring-2 ring-indigo-200 shadow-xs"
                          : "bg-slate-50 border-slate-200 hover:bg-slate-100/70"
                      }`}
                    >
                      <div className="text-2xl mb-1.5">{p.avatar}</div>
                      <div className="font-semibold text-xs text-slate-900">{p.key}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5 line-clamp-2 leading-relaxed">
                        {p.desc}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Feynman Technique Tip Box */}
              <div className="p-3.5 bg-amber-50/70 rounded-2xl border border-amber-200 text-xs text-amber-900 flex items-start gap-3">
                <span className="text-xl">💡</span>
                <div>
                  <p className="font-semibold text-amber-950">The Feynman Technique Principle</p>
                  <p className="text-[11px] text-amber-800/90 mt-0.5">
                    Avoid quoting formulas directly. Use real-world analogies, draw parallels, and explain <strong>why</strong> things happen step-by-step!
                  </p>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
                <PrimaryButton onClick={handleStartSession} disabled={loading || !topic.trim()}>
                  {loading ? "Starting Session..." : "Enter Feynman Arena →"}
                </PrimaryButton>
              </div>
            </div>
          ) : (
            <div className="flex flex-col h-[55vh]">
              {/* Active Topic Banner */}
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-100">
                    Topic: {sessionData?.concept_topic || topic}
                  </span>
                  <span className="text-xs text-slate-500">
                    Student: {sessionData?.ai_student_persona || persona}
                  </span>
                </div>
                {sessionData?.is_completed && (
                  <button
                    onClick={resetSession}
                    className="text-xs text-indigo-600 hover:underline font-semibold cursor-pointer"
                  >
                    Teach Another Topic
                  </button>
                )}
              </div>

              {/* Messages Container */}
              <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 pb-2">
                {messages.map((m, idx) => {
                  const isUser = m.role === "user";
                  return (
                    <div
                      key={idx}
                      className={`flex items-start gap-2.5 ${isUser ? "flex-row-reverse" : "flex-row"}`}
                    >
                      <div
                        className={`h-7 w-7 rounded-full flex items-center justify-center text-xs shrink-0 ${
                          isUser
                            ? "bg-indigo-600 text-white font-bold"
                            : "bg-amber-100 text-amber-800 border border-amber-200"
                        }`}
                      >
                        {isUser ? "You" : "AI"}
                      </div>
                      <div
                        className={`max-w-[82%] rounded-2xl p-3.5 text-xs ${
                          isUser
                            ? "bg-indigo-600 text-white rounded-tr-xs shadow-xs"
                            : "bg-slate-100 text-slate-800 rounded-tl-xs border border-slate-200"
                        }`}
                      >
                        <MarkdownRenderer content={m.content} />
                      </div>
                    </div>
                  );
                })}

                {loading && (
                  <div className="flex items-center gap-2 text-xs text-slate-400 italic py-1">
                    <div className="h-2 w-2 rounded-full bg-indigo-500 animate-pulse"></div>
                    Your student is processing your explanation...
                  </div>
                )}

                {/* Completed Evaluation Card */}
                {sessionData?.is_completed && sessionData.mastery_rating && (
                  <div className="p-4 bg-gradient-to-br from-emerald-50 to-teal-50 rounded-2xl border border-emerald-200 text-emerald-950 mt-2 shadow-sm animate-scale-up">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <Award className="h-5 w-5 text-emerald-600" />
                        <span className="font-bold text-sm">Feynman Mastery Certificate</span>
                      </div>
                      <span className="text-xs font-extrabold px-2.5 py-1 bg-emerald-600 text-white rounded-full">
                        Score: {sessionData.mastery_rating}/100
                      </span>
                    </div>
                    <p className="text-xs text-emerald-900 leading-relaxed mb-3">
                      {sessionData.clarity_feedback}
                    </p>
                    <div className="flex justify-end gap-2">
                      <PrimaryButton onClick={onClose}>Done (+75 XP)</PrimaryButton>
                    </div>
                  </div>
                )}

                <div ref={chatBottomRef} />
              </div>

              {/* Chat Input */}
              {!sessionData?.is_completed && (
                <form onSubmit={handleSendMessage} className="pt-3 border-t border-slate-100 flex gap-2">
                  <input
                    type="text"
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    placeholder="Explain the concept simply to your student (use analogies)..."
                    disabled={loading}
                    className="flex-1 text-xs px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                  />
                  <PrimaryButton type="submit" disabled={loading || !inputMessage.trim()}>
                    <Send className="h-3.5 w-3.5 mr-1" /> Explain
                  </PrimaryButton>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
