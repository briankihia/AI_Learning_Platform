import React, { useState, useEffect, useRef } from "react";
import {
  Users,
  FileText,
  SlidersHorizontal,
  Plus,
  FileUp,
  MessageCircle,
  ListChecks,
  CheckCircle2,
  AlertCircle,
  Eye,
  DollarSign,
  Coins,
  RotateCcw,
  Edit3,
  CreditCard,
  Sparkles
} from "lucide-react";
import { Card } from "../ui/Card";
import { SubTabs } from "../ui/SubTabs";
import { Pill } from "../ui/Pill";
import { PrimaryButton, SecondaryButton } from "../ui/Button";
import { api } from "../../services/api";
import { MarkdownRenderer } from "../ui/MarkdownRenderer";

export const TeacherWorkspace = ({ tab, onChangeTab }) => {

  const [assignments, setAssignments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Form states
  const [creationMode, setCreationMode] = useState("AI"); // 'AI' | 'PDF' | 'MANUAL'
  const [topic, setTopic] = useState("");
  const [gradeLevel, setGradeLevel] = useState("High School");
  const [difficulty, setDifficulty] = useState("Medium");
  const [numQuestions, setNumQuestions] = useState(3);

  const [title, setTitle] = useState("");
  const [feedbackMode, setFeedbackMode] = useState("INSTANT_SOCRATIC");
  const [aiRigor, setAiRigor] = useState("COACHING");
  const [file, setFile] = useState(null);
  const [questionType, setQuestionType] = useState("AUTO");
  const [questions, setQuestions] = useState([]);
  const [currentQuestionText, setCurrentQuestionText] = useState("");
  const [currentCorrectAnswer, setCurrentCorrectAnswer] = useState("");
  const [currentSteps, setCurrentSteps] = useState("");
  
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [selectedSubmissionChat, setSelectedSubmissionChat] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [selectedAssignmentFilter, setSelectedAssignmentFilter] = useState("ALL");

  // Student Credit Management State
  const [studentCredits, setStudentCredits] = useState([]);
  const [editingStudent, setEditingStudent] = useState(null);
  const [newCreditLimit, setNewCreditLimit] = useState("");
  const [resetUsageChecked, setResetUsageChecked] = useState(false);

  const fileRef = useRef(null);

  const loadStudentCredits = async () => {
    try {
      const data = await api.workspaces.getStudentCredits();
      setStudentCredits(data);
    } catch (err) {
      setError("Failed to load student credit details");
    }
  };

  const handleUpdateCreditLimit = async (e) => {
    e.preventDefault();
    if (!editingStudent) return;
    try {
      setError("");
      await api.workspaces.updateStudentCreditLimit(
        editingStudent.id,
        newCreditLimit,
        resetUsageChecked
      );
      setEditingStudent(null);
      setNewCreditLimit("");
      setResetUsageChecked(false);
      loadStudentCredits();
    } catch (err) {
      setError(err.message || "Failed to update student credit limit");
    }
  };

  const loadAnalytics = async (filterId = selectedAssignmentFilter) => {
    try {
      const stats = await api.assignments.getTeacherDashboardAnalytics(filterId === "ALL" ? null : filterId);
      setAnalytics(stats);
    } catch (err) {
      setError("Failed to load analytics");
    }
  };

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const aList = await api.assignments.list();
      setAssignments(aList);
      
      await loadAnalytics(selectedAssignmentFilter);
    } catch (err) {
      setError(err.message || "Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    if (tab === "credits") {
      loadStudentCredits();
    }
  }, [tab]);

  const handleAddQuestion = () => {
    if (!currentQuestionText || !currentCorrectAnswer) return;
    const stepsArray = currentSteps
      ? currentSteps.split("\n").filter(s => s.trim() !== "")
      : ["Solve the problem directly"];
      
    setQuestions([
      ...questions,
      {
        question_text: currentQuestionText,
        correct_answer: currentCorrectAnswer,
        step_by_step_solution: stepsArray,
      },
    ]);
    setCurrentQuestionText("");
    setCurrentCorrectAnswer("");
    setCurrentSteps("");
  };

  const handleCreateAssignment = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      if (creationMode === "AI") {
        if (!topic) {
          setError("Please enter a topic or subject prompt.");
          setLoading(false);
          return;
        }
        await api.assignments.generate(
          topic,
          title || `${topic} (${gradeLevel})`,
          gradeLevel,
          difficulty,
          numQuestions,
          feedbackMode,
          aiRigor,
          questionType
        );
        setTopic("");
      } else if (creationMode === "PDF" && file) {
        if (!title) {
          setError("Please enter an assignment title.");
          setLoading(false);
          return;
        }
        await api.assignments.uploadPdf(title, file, feedbackMode, aiRigor, questionType);
        setFile(null);
      } else {
        if (!title) {
          setError("Please enter an assignment title.");
          setLoading(false);
          return;
        }
        await api.assignments.create(title, feedbackMode, aiRigor, true, questions);
        setQuestions([]);
      }
      setTitle("");
      setShowCreateForm(false);
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to create assignment");
    } finally {
      setLoading(false);
    }
  };


  const viewAssignmentDetails = async (id) => {
    try {
      const details = await api.assignments.get(id);
      setSelectedAssignment(details);
    } catch (err) {
      setError("Failed to fetch assignment details");
    }
  };

  const loadSubmissionChatHistory = async (submissionId) => {
    try {
      const state = await api.socratic.getChatState(submissionId);
      setSelectedSubmissionChat(state);
    } catch (err) {
      setError("No chat history available for this submission.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-semibold text-slate-900 tracking-tight">
            Teacher Workspace
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5 sm:mt-1">
            Manage assignments, configure Socratic AI rigor, and track student understanding.
          </p>
        </div>
        <PrimaryButton onClick={() => setShowCreateForm(!showCreateForm)} className="w-full sm:w-auto">
          {showCreateForm ? "View Assignments" : "Create Assignment"}
        </PrimaryButton>
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl p-3">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showCreateForm ? (
        <Card className="p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <h2 className="text-base font-semibold text-slate-950">Create New Assignment</h2>
            
            {/* Mode selection tabs */}
            <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-lg text-xs font-medium w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setCreationMode("AI")}
                className={`flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-md transition-all ${
                  creationMode === "AI"
                    ? "bg-white text-indigo-600 shadow-xs font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-indigo-500" /> AI Generator
              </button>
              <button
                type="button"
                onClick={() => setCreationMode("PDF")}
                className={`flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-md transition-all ${
                  creationMode === "PDF"
                    ? "bg-white text-indigo-600 shadow-xs font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <FileUp className="w-3.5 h-3.5 text-indigo-500" /> PDF Upload
              </button>
              <button
                type="button"
                onClick={() => setCreationMode("MANUAL")}
                className={`flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-md transition-all ${
                  creationMode === "MANUAL"
                    ? "bg-white text-indigo-600 shadow-xs font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Plus className="w-3.5 h-3.5 text-indigo-500" /> Manual Setup
              </button>
            </div>
          </div>


          <form onSubmit={handleCreateAssignment} className="space-y-4">
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="sm:col-span-1">
                <label className="text-xs font-semibold text-slate-500 mb-1.5 block">
                  Assignment Title {creationMode === "AI" && "(Optional)"}
                </label>
                <input
                  type="text"
                  required={creationMode !== "AI"}
                  placeholder={creationMode === "AI" ? "Auto-generated if empty" : "e.g. Calculus Derivatives Quiz"}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 mb-1.5 block">Feedback Mode</label>
                <select
                  value={feedbackMode}
                  onChange={(e) => setFeedbackMode(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                >
                  <option value="INSTANT_SOCRATIC">Instant Socratic Tutor</option>
                  <option value="EXAM_MODE">Exam Mode (Graded at end)</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 mb-1.5 block">AI Rigor Level</label>
                <select
                  value={aiRigor}
                  onChange={(e) => setAiRigor(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                >
                  <option value="STRICT">Strict (Notation check)</option>
                  <option value="COACHING">Coaching (Guiding hints)</option>
                  <option value="LENIENT">Lenient (High-level concepts)</option>
                </select>
              </div>
            </div>

            {/* Creation Mode Specific Configuration */}
            <div className="border-t border-slate-100 pt-4">
              {creationMode === "AI" && (
                <div className="border border-indigo-100 bg-indigo-50/40 rounded-xl p-4 space-y-4">
                  <div className="flex items-center gap-2 text-indigo-700 font-semibold text-xs uppercase tracking-wider">
                    <Sparkles className="w-4 h-4" /> AI Assignment Prompt Generator
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label className="text-xs font-semibold text-slate-600 mb-1 block">Topic / Subject Prompt</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Quadratic Factoring, Newton's Laws of Motion, Photosynthesis"
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 mb-1 block">Target Grade Level</label>
                      <select
                        value={gradeLevel}
                        onChange={(e) => setGradeLevel(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-indigo-500"
                      >
                        <option value="Middle School">Middle School (Grades 6-8)</option>
                        <option value="High School">High School (Grades 9-12)</option>
                        <option value="AP/IB Level">AP / IB Advanced Level</option>
                        <option value="College/University">College / University</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 mb-1 block">Difficulty Level</label>
                      <select
                        value={difficulty}
                        onChange={(e) => setDifficulty(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-indigo-500"
                      >
                        <option value="Easy">Easy (Foundational)</option>
                        <option value="Medium">Medium (Balanced)</option>
                        <option value="Hard">Hard (Challenging)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 mb-1 block">Number of Questions ({numQuestions})</label>
                      <input
                        type="range"
                        min="1"
                        max="10"
                        value={numQuestions}
                        onChange={(e) => setNumQuestions(e.target.value)}
                        className="w-full h-2 bg-indigo-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 mb-1 block">Question Format</label>
                      <select
                        value={questionType}
                        onChange={(e) => setQuestionType(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-indigo-500"
                      >
                        <option value="AUTO">Auto-Detect / Math Problem</option>
                        <option value="OPEN_ENDED">Open-Ended Reasoning</option>
                        <option value="MULTIPLE_CHOICE">Multiple Choice Options</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {creationMode === "PDF" && (
                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3">
                  <span className="text-xs font-bold text-slate-700 block mb-1">PDF Structured Auto-Extraction</span>
                  <p className="text-[11px] text-slate-400 mb-3">Upload your worksheet PDF and the Socratic AI will auto-extract questions & solutions.</p>
                  
                  <div
                    onClick={() => fileRef.current?.click()}
                    className="border-2 border-dashed border-slate-200 hover:border-indigo-300 hover:bg-white rounded-xl py-6 flex flex-col items-center justify-center cursor-pointer transition-all duration-200"
                  >
                    <input
                      ref={fileRef}
                      type="file"
                      accept=".pdf"
                      className="hidden"
                      onChange={(e) => setFile(e.target.files?.[0] || null)}
                    />
                    <FileUp className="h-6 w-6 text-indigo-500 mb-1" />
                    <span className="text-xs font-medium text-slate-600">
                      {file ? file.name : "Select worksheet PDF"}
                    </span>
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-slate-500 mb-1 block uppercase tracking-wider">Extraction Mode</label>
                    <select
                      value={questionType}
                      onChange={(e) => setQuestionType(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-indigo-500 font-medium text-slate-700"
                    >
                      <option value="AUTO">Auto-Detect Type</option>
                      <option value="OPEN_ENDED">Open-Ended Only</option>
                      <option value="MULTIPLE_CHOICE">Multiple Choice Only</option>
                    </select>
                  </div>
                </div>
              )}

              {creationMode === "MANUAL" && (
                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3">
                  <span className="text-xs font-bold text-slate-700 block mb-2">Manual Question Creation</span>
                  <div className="space-y-3">
                    <div>
                      <input
                        type="text"
                        placeholder="Question prompt e.g. Solve 2x = 10"
                        value={currentQuestionText}
                        onChange={(e) => setCurrentQuestionText(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Correct answer e.g. 5"
                        value={currentCorrectAnswer}
                        onChange={(e) => setCurrentCorrectAnswer(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-indigo-500"
                      />
                      <textarea
                        rows={1}
                        placeholder="Steps (one per line)"
                        value={currentSteps}
                        onChange={(e) => setCurrentSteps(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-indigo-500 resize-none"
                      />
                    </div>
                    <SecondaryButton type="button" onClick={handleAddQuestion} className="w-full justify-center text-xs py-1.5">
                      Add Question ({questions.length} added)
                    </SecondaryButton>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <SecondaryButton type="button" onClick={() => setShowCreateForm(false)}>Cancel</SecondaryButton>
              <PrimaryButton type="submit" disabled={loading}>
                {loading
                  ? "Processing..."
                  : creationMode === "AI"
                  ? "Generate Assignment with AI"
                  : creationMode === "PDF"
                  ? "Upload & Parse PDF"
                  : "Publish Assignment"}
              </PrimaryButton>
            </div>
          </form>
        </Card>
      ) : (

        <>
          {tab === "assignments" && (
            <div className="grid md:grid-cols-3 gap-6">
              {/* Left: list of assignments */}
              <div className="md:col-span-1 space-y-4">
                <Card className="p-0 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/50">
                    <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Assignment List</span>
                  </div>
                  <div className="divide-y divide-slate-100 max-h-[calc(100vh-240px)] overflow-y-auto">
                    {assignments.length === 0 ? (
                      <p className="text-center py-6 text-xs text-slate-400">No assignments created yet.</p>
                    ) : (
                      assignments.map((a) => (
                        <button
                          key={a.id}
                          onClick={() => viewAssignmentDetails(a.id)}
                          className={`w-full text-left p-4 hover:bg-slate-50/50 flex flex-col gap-1 transition-all duration-200 ${
                            selectedAssignment?.id === a.id ? "bg-indigo-50/30 border-l-4 border-indigo-600" : ""
                          }`}
                        >
                          <span className="text-sm font-semibold text-slate-800">{a.title}</span>
                          <div className="flex gap-2 text-[10px]">
                            <Pill tone={a.feedback_mode === "INSTANT_SOCRATIC" ? "amber" : "slate"}>
                              {a.feedback_mode === "INSTANT_SOCRATIC" ? "Socratic" : "Exam"}
                            </Pill>
                            <Pill tone="indigo">{a.ai_rigor}</Pill>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </Card>
              </div>

              {/* Right: Selected assignment details */}
              <div className="md:col-span-2">
                {selectedAssignment ? (
                  <Card className="p-6 max-h-[calc(100vh-240px)] overflow-y-auto">
                    <div className="flex justify-between items-start border-b border-slate-100 pb-4 mb-4">
                      <div>
                        <h3 className="font-semibold text-slate-900 text-base">{selectedAssignment.title}</h3>
                        <p className="text-xs text-slate-400 mt-1">Assignment ID: {selectedAssignment.id}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <SecondaryButton
                          onClick={() => {
                            setSelectedAssignmentFilter(selectedAssignment.id);
                            loadAnalytics(selectedAssignment.id);
                            if (onChangeTab) onChangeTab("submissions");
                          }}
                          className="text-xs px-2.5 py-1"
                        >
                          View Submissions
                        </SecondaryButton>
                        <Pill tone="green">Published</Pill>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">Questions ({selectedAssignment.questions?.length})</span>
                      {selectedAssignment.questions?.length === 0 ? (
                        <p className="text-xs text-slate-400 bg-slate-50 border border-slate-200 rounded-xl p-4 text-center">
                          Extracting questions from PDF background task... Refresh list shortly.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {selectedAssignment.questions.map((q, idx) => (
                            <div key={q.id} className="border border-slate-100 rounded-xl p-4 bg-slate-50/30">
                              <span className="text-xs font-bold text-slate-500 block mb-1">Question {idx + 1}</span>
                              <p className="text-sm font-medium text-slate-800 mb-2">{q.question_text}</p>
                              <div className="text-xs text-slate-500">
                                <span className="font-semibold">Correct Answer: </span>
                                <span className="bg-emerald-50 border border-emerald-100 text-emerald-700 px-2 py-0.5 rounded font-mono text-[11px]">{q.correct_answer}</span>
                              </div>
                              {q.step_by_step_solution?.length > 0 && (
                                <div className="mt-3 border-t border-slate-100 pt-2">
                                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Step by Step Solution</span>
                                  <ol className="list-decimal pl-4 text-xs text-slate-500 space-y-1">
                                    {q.step_by_step_solution.map((step, sIdx) => (
                                      <li key={sIdx}>{step}</li>
                                    ))}
                                  </ol>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </Card>
                ) : (
                  <Card className="h-64 flex flex-col items-center justify-center text-center p-6 border border-dashed border-slate-200">
                    <FileText className="h-10 w-10 text-slate-300 mb-2" />
                    <h3 className="font-semibold text-slate-700 text-sm">No Assignment Selected</h3>
                    <p className="text-xs text-slate-400 mt-1 max-w-xs">Select an assignment from the list on the left to inspect its parsed questions and tutoring variables.</p>
                  </Card>
                )}
              </div>
            </div>
          )}

          {tab === "submissions" && (
            <div className="space-y-6">
              {/* Assignment Filter Selector */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
                <div>
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">Filter Submissions & Analytics</span>
                  <span className="text-[11px] text-slate-500">Select an assignment to view specific student submission progress and accuracy</span>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-slate-600 whitespace-nowrap">Assignment:</label>
                  <select
                    value={selectedAssignmentFilter}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedAssignmentFilter(val);
                      loadAnalytics(val);
                    }}
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500 min-w-[220px]"
                  >
                    <option value="ALL">All Assignments Combined</option>
                    {assignments.map((a) => (
                      <option key={a.id} value={a.id}>{a.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Overview Analytics Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="p-4 bg-indigo-50/50 border border-indigo-100">
                  <span className="text-xs font-bold text-indigo-700 uppercase tracking-wider block">Class Average Progress</span>
                  <span className="text-2xl font-bold text-slate-800 mt-2 block">
                    {analytics?.student_progress?.length
                      ? Math.round(analytics.student_progress.reduce((acc, s) => acc + s.progress_percentage, 0) / analytics.student_progress.length)
                      : 0}%
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1 block">Completion rate across all students</span>
                </Card>
                <Card className="p-4 bg-emerald-50/50 border border-emerald-100">
                  <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider block">Class Average Accuracy</span>
                  <span className="text-2xl font-bold text-slate-800 mt-2 block">
                    {analytics?.student_progress?.length
                      ? Math.round(analytics.student_progress.reduce((acc, s) => acc + s.accuracy_percentage, 0) / analytics.student_progress.length)
                      : 0}%
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1 block">First-attempt correct answers</span>
                </Card>
                <Card className="p-4 bg-amber-50/50 border border-amber-100">
                  <span className="text-xs font-bold text-amber-700 uppercase tracking-wider block">AI Tutoring Interactions</span>
                  <span className="text-2xl font-bold text-slate-800 mt-2 block">
                    {analytics?.student_progress?.reduce((acc, s) => acc + s.ai_chats_count, 0) || 0}
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1 block">Total questions solved with Socratic help</span>
                </Card>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
                {/* Student Practice Roster */}
                <div className="lg:col-span-2 space-y-4 sm:space-y-6">
                  <Card className="p-4 sm:p-5">
                    <h3 className="font-semibold text-slate-900 text-sm mb-4">Student Progress & Accuracy Roster</h3>
                    
                    {!analytics?.student_progress?.length ? (
                      <p className="text-center py-8 text-xs text-slate-400">No student activity logged in this workspace yet.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs min-w-[480px]">
                          <thead>
                            <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase tracking-wider">
                              <th className="pb-2.5">Student Email</th>
                              <th className="pb-2.5">Progress</th>
                              <th className="pb-2.5">Accuracy</th>
                              <th className="pb-2.5 text-center">AI Chats</th>
                              <th className="pb-2.5 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-medium">
                            {analytics.student_progress.map((s) => (
                              <tr
                                key={s.student_id}
                                className={`hover:bg-slate-50/50 cursor-pointer ${
                                  selectedStudent?.student_id === s.student_id ? "bg-indigo-50/20" : ""
                                }`}
                                onClick={() => setSelectedStudent(s)}
                              >
                                <td className="py-3 text-slate-800 font-semibold">{s.student_email}</td>
                                <td className="py-3">
                                  <div className="flex items-center gap-2">
                                    <div className="w-20 bg-slate-100 h-1.5 rounded-full overflow-hidden shrink-0">
                                      <div className="bg-indigo-600 h-full rounded-full" style={{ width: `${s.progress_percentage}%` }} />
                                    </div>
                                    <span className="text-[11px] text-slate-600">{s.submitted_questions}/{s.total_questions} ({s.progress_percentage}%)</span>
                                  </div>
                                </td>
                                <td className="py-3">
                                  <Pill tone={s.accuracy_percentage >= 70 ? "green" : s.accuracy_percentage >= 40 ? "amber" : "red"}>
                                    {s.accuracy_percentage}%
                                  </Pill>
                                </td>
                                <td className="py-3 text-center text-slate-600 font-semibold">{s.ai_chats_count}</td>
                                <td className="py-3 text-right">
                                  <SecondaryButton onClick={(e) => { e.stopPropagation(); setSelectedStudent(s); }} className="px-2 py-1 text-[10px]">
                                    Review Diagnostic
                                  </SecondaryButton>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </Card>

                  {/* Strengths & Weaknesses Panel */}
                  {selectedStudent && (
                    <Card className="p-4 sm:p-5 border border-indigo-100 bg-indigo-50/5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3.5">
                        <div>
                          <h3 className="font-semibold text-slate-900 text-sm">Concept Diagnosis: {selectedStudent.student_email}</h3>
                          <p className="text-[10px] text-slate-400">Analysis of topic performance based on attempts</p>
                        </div>
                        <SecondaryButton onClick={() => setSelectedStudent(null)} className="px-2.5 py-1 text-[10px] self-start sm:self-auto">Clear</SecondaryButton>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                        <div className="p-3 bg-emerald-50/30 border border-emerald-100 rounded-xl">
                          <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wide block mb-1.5">Strengths (Correct on First Try)</span>
                          {selectedStudent.correct_questions > 0 ? (
                            <p className="text-xs text-slate-600">Demonstrates strong conceptual understanding and accuracy in **{selectedStudent.correct_questions}** questions.</p>
                          ) : (
                            <p className="text-xs text-slate-400">No questions answered correct on the first attempt yet.</p>
                          )}
                        </div>
                        <div className="p-3 bg-red-50/30 border border-red-100 rounded-xl">
                          <span className="text-[11px] font-bold text-red-700 uppercase tracking-wide block mb-1.5">Weaknesses (Needed AI Help / Retry)</span>
                          {selectedStudent.submitted_questions - selectedStudent.correct_questions > 0 ? (
                            <p className="text-xs text-slate-600">Encountered difficulties or required AI Socratic support on **{selectedStudent.submitted_questions - selectedStudent.correct_questions}** questions.</p>
                          ) : (
                            <p className="text-xs text-slate-400">No struggle points detected yet.</p>
                          )}
                        </div>
                      </div>
                    </Card>
                  )}
                </div>

                <div className="lg:col-span-1 space-y-4 sm:space-y-6">
                  {/* Topic Weaknesses (Most Failed) */}
                  <Card className="p-4">
                    <div className="mb-3">
                      <h3 className="font-semibold text-slate-900 text-sm">Topic Weaknesses (Most Failed)</h3>
                      <p className="text-[10px] text-slate-400 mt-0.5">Questions with the highest classroom failure rates</p>
                    </div>
                    
                    {!analytics?.most_failed_questions?.length ? (
                      <p className="text-center py-6 text-xs text-slate-400">No failed questions logged yet.</p>
                    ) : (
                      <div className="space-y-2.5 max-h-72 sm:max-h-56 overflow-y-auto pr-0.5">
                        {analytics.most_failed_questions.map((q, idx) => (
                          <div key={idx} className="p-3 bg-slate-50 border border-slate-100 rounded-xl text-xs leading-relaxed">
                            <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
                              <span className="font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded text-[9px] uppercase tracking-wider">
                                Failed {q.fail_count}x
                              </span>
                              <span className="text-[10px] text-slate-500 font-semibold font-mono bg-white border border-slate-200 px-1.5 py-0.5 rounded">
                                Key: {q.correct_answer}
                              </span>
                            </div>
                            <p className="text-slate-800 font-medium text-xs break-words">{q.question_text}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>

                  {/* Socratic AI Help Chats Inspector */}
                  <Card className="p-4">
                    <div className="mb-3">
                      <h3 className="font-semibold text-slate-900 text-sm flex items-center gap-1.5">
                        <MessageCircle className="h-4 w-4 text-indigo-600 shrink-0" /> Socratic AI Chat Inspector
                      </h3>
                      <p className="text-[10px] text-slate-400 mt-0.5">Click any student session below to load their tutoring chat log.</p>
                    </div>

                    {!analytics?.ai_help_activity?.length ? (
                      <p className="text-center py-8 text-xs text-slate-400 border border-dashed border-slate-100 rounded-lg bg-slate-50/50">
                        No active AI tutoring conversations yet.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-64 sm:max-h-56 overflow-y-auto pr-0.5 mb-3.5">
                        {analytics.ai_help_activity.map((session, idx) => (
                          <div
                            key={idx}
                            onClick={() => loadSubmissionChatHistory(session.submission_id)}
                            className="p-3 bg-indigo-50/20 hover:bg-indigo-50/60 border border-indigo-100 rounded-xl text-xs cursor-pointer transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div className="min-w-0 flex-1">
                              <span className="font-bold text-slate-800 block text-xs truncate">{session.student_email}</span>
                              <span className="text-[11px] text-slate-500 block font-normal italic mt-0.5 line-clamp-2 sm:line-clamp-1 break-words">
                                Q: {session.question_text}
                              </span>
                            </div>
                            <Pill tone="amber" className="shrink-0 text-[10px] self-start sm:self-center">
                              {session.message_count} msgs
                            </Pill>
                          </div>
                        ))}
                      </div>
                    )}

                    {selectedSubmissionChat && (
                      <div className="border-t border-slate-100 pt-3 mt-3 space-y-2.5 animate-fade-in">
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="font-bold text-slate-700 uppercase tracking-wide text-[11px]">Transcript Log</span>
                          <button
                            onClick={() => setSelectedSubmissionChat(null)}
                            className="text-[11px] text-slate-500 font-semibold hover:text-slate-700 px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                          >
                            Close
                          </button>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 max-h-[280px] sm:max-h-[220px] overflow-y-auto space-y-2.5">
                          {selectedSubmissionChat.chat_history.map((msg, idx) => (
                            <div key={idx} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                              <div className={`max-w-[95%] sm:max-w-[90%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                                msg.role === "user"
                                  ? "bg-indigo-600 text-white rounded-br-sm"
                                  : "bg-white border border-slate-200 text-slate-700 rounded-bl-sm shadow-xs"
                              }`}>
                                <span className="font-bold block text-[9px] opacity-75 uppercase tracking-wide mb-0.5">{msg.role}</span>
                                <MarkdownRenderer content={msg.content} />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </Card>
                </div>
              </div>
            </div>
          )}

          {tab === "credits" && (
            <div className="space-y-6">
              {/* Header card */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">AI API Credit & Token Manager</h3>
                  <p className="text-xs text-slate-500 mt-1">Assign real API dollar ($) limits per student, track token consumption, and manage AI usage quotas.</p>
                </div>
                <SecondaryButton onClick={loadStudentCredits} className="text-xs">
                  <RotateCcw className="h-3.5 w-3.5 mr-1.5" /> Refresh Credits
                </SecondaryButton>
              </div>

              {/* Overview Analytics */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="p-4 bg-indigo-50/50 border border-indigo-100">
                  <span className="text-xs font-bold text-indigo-700 uppercase tracking-wider block">Total Workspace Credit</span>
                  <span className="text-2xl font-bold text-slate-800 mt-2 block">
                    ${studentCredits.reduce((acc, s) => acc + parseFloat(s.credit_limit_usd || 0), 0).toFixed(2)}
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1 block">Total allocated dollar budget</span>
                </Card>
                <Card className="p-4 bg-emerald-50/50 border border-emerald-100">
                  <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider block">Total API Spend</span>
                  <span className="text-2xl font-bold text-slate-800 mt-2 block">
                    ${studentCredits.reduce((acc, s) => acc + parseFloat(s.credit_used_usd || 0), 0).toFixed(4)}
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1 block">Real API consumption in USD</span>
                </Card>
                <Card className="p-4 bg-amber-50/50 border border-amber-100">
                  <span className="text-xs font-bold text-amber-700 uppercase tracking-wider block">Total Tokens Consumed</span>
                  <span className="text-2xl font-bold text-slate-800 mt-2 block">
                    {studentCredits.reduce((acc, s) => acc + (s.tokens_used || 0), 0).toLocaleString()}
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1 block">Raw Gemini API tokens</span>
                </Card>
              </div>

              {/* Student Credit Roster Table */}
              <Card className="p-0 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Student API Credit Quotas</span>
                  <span className="text-[11px] text-slate-400">Gemini 2.5 Flash API Billing ($0.075 / 1M Input, $0.30 / 1M Output)</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100/50 border-b border-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        <th className="py-3 px-4">Student</th>
                        <th className="py-3 px-4">Role</th>
                        <th className="py-3 px-4">Assigned Credit ($)</th>
                        <th className="py-3 px-4">Used ($)</th>
                        <th className="py-3 px-4">Tokens Used</th>
                        <th className="py-3 px-4">Remaining ($)</th>
                        <th className="py-3 px-4">Usage Bar</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {studentCredits.length === 0 ? (
                        <tr>
                          <td colSpan="8" className="text-center py-6 text-slate-400">No students found in workspace.</td>
                        </tr>
                      ) : (
                        studentCredits.map((s) => {
                          const limit = parseFloat(s.credit_limit_usd || 0);
                          const used = parseFloat(s.credit_used_usd || 0);
                          const pct = s.percentage_used || 0;
                          return (
                            <tr key={s.id} className="hover:bg-slate-50/50 transition-colors">
                              <td className="py-3 px-4 font-semibold text-slate-900">{s.email}</td>
                              <td className="py-3 px-4">
                                <Pill tone={s.role === "Teacher" ? "indigo" : "slate"}>{s.role}</Pill>
                              </td>
                              <td className="py-3 px-4 font-bold text-slate-800">${limit.toFixed(2)}</td>
                              <td className="py-3 px-4 font-semibold text-slate-600">${used.toFixed(4)}</td>
                              <td className="py-3 px-4 font-mono text-indigo-600">{s.tokens_used.toLocaleString()}</td>
                              <td className="py-3 px-4 font-bold text-emerald-600">${parseFloat(s.remaining_credit_usd || 0).toFixed(2)}</td>
                              <td className="py-3 px-4 w-32">
                                <div className="space-y-1">
                                  <div className="flex justify-between text-[10px] text-slate-500 font-semibold">
                                    <span>{pct}%</span>
                                  </div>
                                  <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full transition-all duration-300 ${
                                        pct >= 90 ? "bg-red-500" : pct >= 70 ? "bg-amber-500" : "bg-emerald-500"
                                      }`}
                                      style={{ width: `${Math.min(100, pct)}%` }}
                                    ></div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right">
                                <SecondaryButton
                                  onClick={() => {
                                    setEditingStudent(s);
                                    setNewCreditLimit(s.credit_limit_usd.toString());
                                    setResetUsageChecked(false);
                                  }}
                                  className="text-[11px] px-2.5 py-1"
                                >
                                  <Edit3 className="h-3 w-3 mr-1" /> Edit Credit
                                </SecondaryButton>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Edit Credit Modal */}
              {editingStudent && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                  <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-xl space-y-4">
                    <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                      <div>
                        <h3 className="font-bold text-slate-900 text-sm">Assign Credit Limit</h3>
                        <p className="text-xs text-slate-400 mt-0.5">{editingStudent.email}</p>
                      </div>
                      <Pill tone="indigo">${parseFloat(editingStudent.credit_used_usd).toFixed(4)} spent</Pill>
                    </div>

                    <form onSubmit={handleUpdateCreditLimit} className="space-y-4">
                      <div>
                        <label className="text-xs font-semibold text-slate-600 mb-1 block">New API Dollar Credit Limit ($)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          required
                          value={newCreditLimit}
                          onChange={(e) => setNewCreditLimit(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:border-indigo-500"
                          placeholder="e.g. 100.00"
                        />
                        <span className="text-[10px] text-slate-400 mt-1 block">
                          Assigning $100.00 allows approx. 200,000,000 tokens on Gemini 2.5 Flash.
                        </span>
                      </div>

                      <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
                        <input
                          type="checkbox"
                          id="resetUsage"
                          checked={resetUsageChecked}
                          onChange={(e) => setResetUsageChecked(e.target.checked)}
                          className="rounded text-indigo-600 focus:ring-indigo-500 h-4 w-4"
                        />
                        <label htmlFor="resetUsage" className="text-xs text-slate-700 font-medium cursor-pointer">
                          Reset student's used dollar spend & tokens to $0.00
                        </label>
                      </div>

                      <div className="flex justify-end gap-2 pt-2">
                        <SecondaryButton type="button" onClick={() => setEditingStudent(null)}>Cancel</SecondaryButton>
                        <PrimaryButton type="submit">Save Dollar Credit Limit</PrimaryButton>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
