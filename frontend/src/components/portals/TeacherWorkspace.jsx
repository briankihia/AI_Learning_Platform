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
  Sparkles,
  AlertTriangle,
  Send,
  Lightbulb,
  Copy,
  Check,
  ChevronRight,
  HelpCircle,
  X,
  Radio,
  UserPlus,
  Mail,
  Key,
  Zap
} from "lucide-react";
import { Card } from "../ui/Card";
import { SubTabs } from "../ui/SubTabs";
import { Pill } from "../ui/Pill";
import { PrimaryButton, SecondaryButton } from "../ui/Button";
import { api } from "../../services/api";
import { MarkdownRenderer } from "../ui/MarkdownRenderer";

export const TeacherWorkspace = ({ tab, onChangeTab }) => {

  // Student Enrollment State (Resend Email Dispatch)
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [enrollMode, setEnrollMode] = useState("single"); // 'single' | 'bulk'
  const [enrollEmail, setEnrollEmail] = useState("");
  const [enrollPassword, setEnrollPassword] = useState("");
  const [enrollBulkText, setEnrollBulkText] = useState("");
  const [enrolling, setEnrolling] = useState(false);
  const [enrollResult, setEnrollResult] = useState(null);
  const [enrollError, setEnrollError] = useState("");

  const [assignments, setAssignments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [creationMode, setCreationMode] = useState("AI"); // 'AI' | 'PDF' | 'MANUAL'
  const [topic, setTopic] = useState("");
  const [title, setTitle] = useState("");
  const [feedbackMode, setFeedbackMode] = useState("INSTANT_SOCRATIC");
  const [aiRigor, setAiRigor] = useState("COACHING");
  const [gradeLevel, setGradeLevel] = useState("High School");
  const [difficulty, setDifficulty] = useState("Medium");
  const [numQuestions, setNumQuestions] = useState(3);
  const [questionType, setQuestionType] = useState("AUTO");
  const [isPublished, setIsPublished] = useState(true);
  const [file, setFile] = useState(null);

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

  // Phase 2: Live Stalled Alerts & Classwide Misconception Analytics State
  const [misconceptions, setMisconceptions] = useState([]);
  const [loadingMisconceptions, setLoadingMisconceptions] = useState(false);
  const [stalledModalStudent, setStalledModalStudent] = useState(null);
  const [teacherHintText, setTeacherHintText] = useState("");
  const [sendingHint, setSendingHint] = useState(false);
  const [hintSuccess, setHintSuccess] = useState("");
  const [copiedRemediationId, setCopiedRemediationId] = useState(null);

  // 1-Click Targeted Remediation Assignment State
  const [remediationModalCluster, setRemediationModalCluster] = useState(null);
  const [remediationTitle, setRemediationTitle] = useState("");
  const [remediationGradeLevel, setRemediationGradeLevel] = useState("High School");
  const [selectedCohort, setSelectedCohort] = useState([]);
  const [generatingRemediation, setGeneratingRemediation] = useState(false);
  const [remediationSuccessMsg, setRemediationSuccessMsg] = useState("");
  const [remediationError, setRemediationError] = useState("");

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

  const handleEnrollStudent = async (e) => {
    e.preventDefault();
    setEnrolling(true);
    setEnrollError("");
    setEnrollResult(null);

    try {
      if (enrollMode === "single") {
        if (!enrollEmail || !enrollEmail.includes("@")) {
          setEnrollError("Please provide a valid student email address");
          setEnrolling(false);
          return;
        }
        const res = await api.workspaces.inviteStudent(enrollEmail.trim(), enrollPassword.trim() || null);
        setEnrollResult(res);
        setEnrollEmail("");
        setEnrollPassword("");
      } else {
        const rawEmails = enrollBulkText
          .split(/[\n,]+/)
          .map((e) => e.trim())
          .filter((e) => e.length > 0 && e.includes("@"));

        if (rawEmails.length === 0) {
          setEnrollError("Please enter at least one valid student email");
          setEnrolling(false);
          return;
        }
        const res = await api.workspaces.bulkInviteStudents(rawEmails);
        setEnrollResult({
          status: "bulk_complete",
          results: res,
          message: `Successfully processed ${res.length} student invitations! Welcome emails sent via Resend.`
        });
        setEnrollBulkText("");
      }
      await loadAnalytics(selectedAssignmentFilter);
      loadStudentCredits();
    } catch (err) {
      setEnrollError(err.message || "Failed to enroll student");
    } finally {
      setEnrolling(false);
    }
  };

  const handleSendTeacherHint = async (e) => {
    e.preventDefault();
    if (!stalledModalStudent || !teacherHintText.trim()) return;
    setSendingHint(true);
    setHintSuccess("");
    try {
      await api.socratic.sendTeacherIntervention(
        stalledModalStudent.submission_id,
        teacherHintText.trim()
      );
      setHintSuccess("Teacher guidance hint delivered directly into student's Socratic dialogue!");
      setTeacherHintText("");
      setTimeout(() => {
        setStalledModalStudent(null);
        setHintSuccess("");
      }, 1800);
      loadAnalytics(selectedAssignmentFilter);
    } catch (err) {
      setError(err.message || "Failed to deliver teacher hint");
    } finally {
      setSendingHint(false);
    }
  };

  const handleCopyRemediation = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedRemediationId(id);
    setTimeout(() => setCopiedRemediationId(null), 2000);
  };

  const loadAnalytics = async (filterId = selectedAssignmentFilter) => {
    try {
      const stats = await api.assignments.getTeacherDashboardAnalytics(filterId === "ALL" ? null : filterId);
      setAnalytics(stats);
    } catch (err) {
      console.warn("Failed to load analytics", err);
    }
  };

  const loadMisconceptionsData = async (filterId = selectedAssignmentFilter) => {
    try {
      setLoadingMisconceptions(true);
      const misc = await api.assignments.getMisconceptions(filterId === "ALL" ? null : filterId);
      setMisconceptions(misc || []);
    } catch (err) {
      console.warn("Failed to load misconceptions", err);
    } finally {
      setLoadingMisconceptions(false);
    }
  };

  const loadInitialData = async () => {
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

  // Initial mount
  useEffect(() => {
    loadInitialData();
  }, []);

  // Smooth, non-blocking tab transition
  useEffect(() => {
    if (tab === "credits") {
      loadStudentCredits();
    } else if (tab === "misconceptions") {
      if (misconceptions.length === 0) {
        loadMisconceptionsData(selectedAssignmentFilter);
      }
    } else if (tab === "live_monitor" || tab === "roster" || tab === "submissions") {
      loadAnalytics(selectedAssignmentFilter);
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

  const handleOpenRemediationModal = (cluster) => {
    setRemediationModalCluster(cluster);
    setRemediationTitle(`Remediation: ${cluster.misconception_name}`);
    setSelectedCohort(cluster.affected_students || []);
    setRemediationGradeLevel(gradeLevel || "High School");
    setRemediationError("");
    setRemediationSuccessMsg("");
  };

  const handleToggleCohortStudent = (email) => {
    setSelectedCohort((prev) =>
      prev.includes(email) ? prev.filter((e) => e !== email) : [...prev, email]
    );
  };

  const handleSelectAllCohort = () => {
    if (!remediationModalCluster) return;
    setSelectedCohort(remediationModalCluster.affected_students || []);
  };

  const handleDeselectAllCohort = () => {
    setSelectedCohort([]);
  };

  const handleGenerateRemediation = async (e) => {
    e.preventDefault();
    if (!remediationModalCluster) return;
    setGeneratingRemediation(true);
    setRemediationError("");
    setRemediationSuccessMsg("");

    try {
      const created = await api.assignments.generateRemediation(
        remediationModalCluster.misconception_name,
        remediationModalCluster.root_cause,
        remediationModalCluster.question_text,
        remediationModalCluster.recommended_remediation,
        selectedCohort,
        remediationTitle.trim() || undefined,
        remediationGradeLevel
      );

      setRemediationSuccessMsg(
        `Targeted worksheet "${created.title}" successfully created with 3 diagnostic questions and assigned to ${selectedCohort.length} student(s)!`
      );
      await loadData();
    } catch (err) {
      setRemediationError(err.message || "Failed to generate remediation worksheet.");
    } finally {
      setGeneratingRemediation(false);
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

          {/* Tab 2: Live Activity & Stalls */}
          {tab === "live_monitor" && (
            <div className="space-y-6">
              {/* Header & Filter */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-xl bg-amber-500 text-white flex items-center justify-center animate-pulse shrink-0">
                    <Radio className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                      Live Classroom Activity & Stalled Monitor
                    </h3>
                    <p className="text-xs text-slate-500">Real-time Socratic dialogues, student confusion points, and direct teacher interventions</p>
                  </div>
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
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500 min-w-[200px]"
                  >
                    <option value="ALL">All Assignments</option>
                    {assignments.map((a) => (
                      <option key={a.id} value={a.id}>{a.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Live Stalled Students Alert Banner */}
              {analytics?.stalled_students?.length > 0 ? (
                <div className="bg-amber-50/90 border-2 border-amber-300/80 rounded-2xl p-4 sm:p-5 shadow-xs animate-fade-in space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
                      <h3 className="font-bold text-amber-950 text-sm">
                        🚨 {analytics.stalled_students.length} Student{analytics.stalled_students.length > 1 ? "s" : ""} Stalled in Socratic Dialogue
                      </h3>
                    </div>
                    <span className="text-[11px] font-semibold text-amber-800 bg-amber-200/70 border border-amber-300 px-2.5 py-0.5 rounded-full self-start sm:self-auto">
                      Action Required
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {analytics.stalled_students.map((stalled, idx) => (
                      <div key={idx} className="bg-white border border-amber-200/80 rounded-xl p-3.5 shadow-xs flex flex-col justify-between gap-3">
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="font-bold text-slate-800 text-xs truncate">{stalled.student_email}</span>
                            <Pill tone={stalled.severity === "HIGH" ? "red" : stalled.severity === "MEDIUM" ? "amber" : "slate"}>
                              {stalled.severity} RISK · {stalled.exchange_count} msgs
                            </Pill>
                          </div>
                          <p className="text-[11px] font-semibold text-indigo-700 truncate">Worksheet: {stalled.assignment_title}</p>
                          <p className="text-xs text-slate-700 font-medium line-clamp-2 mt-1">Q: {stalled.question_text}</p>
                          <div className="mt-2 p-2 bg-slate-50 border border-slate-100 rounded-lg text-[11px] text-slate-600 italic">
                            <span className="font-bold text-slate-400 block not-italic text-[9px] uppercase tracking-wider">Latest Student Thought:</span>
                            "{stalled.last_student_message}"
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => {
                              setStalledModalStudent(stalled);
                              setTeacherHintText(`Here is a hint from your teacher: `);
                            }}
                            className="flex-1 text-[11px] py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Send className="w-3 h-3" /> Send Teacher Hint
                          </button>
                          <SecondaryButton
                            onClick={() => loadSubmissionChatHistory(stalled.submission_id)}
                            className="text-[11px] py-1.5 px-2.5"
                          >
                            <Eye className="w-3 h-3" /> Inspect Chat
                          </SecondaryButton>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="bg-emerald-50/50 border border-emerald-200/80 rounded-2xl p-5 text-center space-y-1.5">
                  <div className="h-9 w-9 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto mb-1">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <h4 className="font-bold text-emerald-900 text-sm">Classroom Tutoring Running Smoothly</h4>
                  <p className="text-xs text-emerald-700/80 max-w-md mx-auto">
                    No students are currently flagged as stalled or stuck in lengthy confusion cycles for this assignment.
                  </p>
                </div>
              )}

              {/* Socratic AI Help Chats Inspector */}
              <Card className="p-4 sm:p-5">
                <div className="mb-3.5 flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-slate-900 text-sm flex items-center gap-1.5">
                      <MessageCircle className="h-4 w-4 text-indigo-600 shrink-0" /> Socratic AI Dialogue Inspector
                    </h3>
                    <p className="text-[10px] text-slate-400 mt-0.5">Click any active conversation below to view the full student-AI dialogue transcript.</p>
                  </div>
                  <span className="text-[11px] text-slate-500 font-semibold bg-slate-100 px-2 py-0.5 rounded-lg">
                    {analytics?.ai_help_activity?.length || 0} active sessions
                  </span>
                </div>

                {!analytics?.ai_help_activity?.length ? (
                  <p className="text-center py-10 text-xs text-slate-400 border border-dashed border-slate-100 rounded-xl bg-slate-50/50">
                    No active AI tutoring conversations logged yet for this assignment.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3.5">
                    {analytics.ai_help_activity.map((session, idx) => (
                      <div
                        key={idx}
                        onClick={() => loadSubmissionChatHistory(session.submission_id)}
                        className={`p-3 rounded-xl text-xs cursor-pointer transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2 border ${
                          selectedSubmissionChat?.submission_id === session.submission_id
                            ? "bg-indigo-50 border-indigo-300 shadow-xs"
                            : "bg-indigo-50/20 hover:bg-indigo-50/60 border-indigo-100"
                        }`}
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
                  <div className="border-t border-slate-100 pt-3.5 mt-3.5 space-y-2.5 animate-fade-in">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-bold text-slate-700 uppercase tracking-wide text-[11px]">Live Transcript Log</span>
                      <button
                        onClick={() => setSelectedSubmissionChat(null)}
                        className="text-[11px] text-slate-500 font-semibold hover:text-slate-700 px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                      >
                        Close Transcript
                      </button>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 max-h-[360px] sm:max-h-[300px] overflow-y-auto space-y-2.5">
                      {selectedSubmissionChat.chat_history.map((msg, idx) => (
                        <div key={idx} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                          <div className={`max-w-[95%] sm:max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                            msg.role === "user"
                              ? "bg-indigo-600 text-white rounded-br-sm"
                              : msg.role === "teacher"
                              ? "bg-amber-100 text-amber-950 border border-amber-300 rounded-bl-sm font-medium shadow-xs"
                              : "bg-white border border-slate-200 text-slate-700 rounded-bl-sm shadow-xs"
                          }`}>
                            <span className={`font-bold block text-[9px] uppercase tracking-wide mb-0.5 ${msg.role === "teacher" ? "text-amber-800" : "opacity-75"}`}>
                              {msg.role === "teacher" ? "👨‍🏫 Teacher Guidance" : msg.role}
                            </span>
                            <MarkdownRenderer content={msg.content} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            </div>
          )}

          {/* Tab 3: Student Progress & Roster (or submissions fallback) */}
          {(tab === "roster" || tab === "submissions") && (
            <div className="space-y-6">
              {/* Assignment Filter Selector */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
                <div>
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">Student Progress & Accuracy Roster</span>
                  <span className="text-[11px] text-slate-500">Monitor completion rates, individual accuracy, and diagnostic attempt history</span>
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
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500 min-w-[200px]"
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

              {/* Student Practice Roster Table */}
              <Card className="p-4 sm:p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <div>
                    <h3 className="font-semibold text-slate-900 text-sm">Class Roster & Accuracy Diagnostics</h3>
                    <p className="text-[11px] text-slate-500">Enrolled students in your classroom workspace</p>
                  </div>
                  <PrimaryButton
                    onClick={() => {
                      setShowEnrollModal(true);
                      setEnrollResult(null);
                      setEnrollError("");
                    }}
                    className="text-xs py-1.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 self-start sm:self-auto"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> + Enroll Student
                  </PrimaryButton>
                </div>
                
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
                                <div className="w-24 bg-slate-100 h-1.5 rounded-full overflow-hidden shrink-0">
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
                              <SecondaryButton onClick={(e) => { e.stopPropagation(); setSelectedStudent(s); }} className="px-2.5 py-1 text-[10px]">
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
                    <div className="p-3.5 bg-emerald-50/30 border border-emerald-100 rounded-xl">
                      <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wide block mb-1.5">Strengths (Correct on First Try)</span>
                      {selectedStudent.correct_questions > 0 ? (
                        <p className="text-xs text-slate-600">Demonstrates strong conceptual understanding and accuracy in **{selectedStudent.correct_questions}** questions.</p>
                      ) : (
                        <p className="text-xs text-slate-400">No questions answered correct on the first attempt yet.</p>
                      )}
                    </div>
                    <div className="p-3.5 bg-red-50/30 border border-red-100 rounded-xl">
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
          )}

          {/* Tab 4: Misconception Insights */}
          {tab === "misconceptions" && (
            <div className="space-y-6">
              {/* Header & Filter */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <Lightbulb className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                      Classwide Misconception Clusters & 2-Minute Remediation
                    </h3>
                    <p className="text-xs text-slate-500">AI-synthesized conceptual confusion patterns and ready-to-teach whiteboard mini-lessons</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={selectedAssignmentFilter}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedAssignmentFilter(val);
                      loadAnalytics(val);
                      loadMisconceptionsData(val);
                    }}
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500 min-w-[200px]"
                  >
                    <option value="ALL">All Assignments</option>
                    {assignments.map((a) => (
                      <option key={a.id} value={a.id}>{a.title}</option>
                    ))}
                  </select>

                  <SecondaryButton
                    disabled={loadingMisconceptions}
                    onClick={() => loadMisconceptionsData(selectedAssignmentFilter)}
                    className="text-xs px-2.5 py-1.5 whitespace-nowrap"
                  >
                    <RotateCcw className={`w-3.5 h-3.5 mr-1 ${loadingMisconceptions ? "animate-spin text-indigo-600" : ""}`} />
                    {loadingMisconceptions ? "Synthesizing AI..." : "Refresh AI Clusters"}
                  </SecondaryButton>
                </div>
              </div>

              {/* Misconception Clusters */}
              <Card className="p-5 border border-indigo-100 bg-linear-to-b from-indigo-50/20 to-white">
                {loadingMisconceptions && misconceptions.length === 0 ? (
                  <div className="text-center py-12 text-xs text-slate-400">
                    <div className="h-6 w-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    Synthesizing diagnostic misconception clusters with AI...
                  </div>
                ) : misconceptions.length === 0 ? (
                  <p className="text-center py-10 text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl bg-white">
                    No high-frequency misconception patterns detected for this assignment yet. As students submit answers, AI will identify collective struggle points.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {misconceptions.map((cluster) => (
                      <div key={cluster.id} className="bg-white border border-indigo-100 rounded-xl p-4 shadow-xs space-y-3 flex flex-col justify-between">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-slate-900 text-sm">{cluster.misconception_name}</span>
                            <Pill tone={cluster.severity === "High" ? "red" : cluster.severity === "Medium" ? "amber" : "indigo"}>
                              {cluster.severity} Impact
                            </Pill>
                          </div>

                          <p className="text-xs text-slate-500 font-normal">
                            <strong className="text-slate-700">Context:</strong> {cluster.question_text}
                          </p>

                          <div className="p-2.5 bg-slate-50 border border-slate-100 rounded-lg text-xs text-slate-700 space-y-1">
                            <span className="font-bold text-slate-500 uppercase tracking-wider text-[10px] block">Root Cause Diagnosis:</span>
                            <p className="leading-relaxed">{cluster.root_cause}</p>
                          </div>

                          <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <Users className="w-3.5 h-3.5 text-slate-400" />
                            <span>Affected ({cluster.affected_students.length}): </span>
                            <span className="font-semibold text-slate-700 truncate max-w-[200px]">
                              {cluster.affected_students.join(", ")}
                            </span>
                          </div>
                        </div>

                        {/* Actionable 2-Min Remediation Box */}
                        <div className="p-3 bg-indigo-50/60 border border-indigo-200/80 rounded-xl space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-indigo-900 uppercase tracking-wider flex items-center gap-1">
                              <Sparkles className="w-3 h-3 text-indigo-600" /> 2-Minute Classroom Remediation
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyRemediation(cluster.id, cluster.recommended_remediation)}
                              className="text-[11px] text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-indigo-100 transition-colors cursor-pointer"
                            >
                              {copiedRemediationId === cluster.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  <span className="text-emerald-700">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy Prompt</span>
                                </>
                              )}
                            </button>
                          </div>
                          <p className="text-xs text-indigo-950 font-medium leading-relaxed">
                            {cluster.recommended_remediation}
                          </p>
                        </div>

                        {/* 1-Click Targeted Remediation CTA */}
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => handleOpenRemediationModal(cluster)}
                            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer hover:shadow-sm"
                          >
                            <Zap className="w-3.5 h-3.5 text-amber-300" />
                            <span>Generate 3-Question Remediation</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {/* Topic Weaknesses (Most Failed Questions) */}
              <Card className="p-4 sm:p-5">
                <div className="mb-3">
                  <h3 className="font-semibold text-slate-900 text-sm">Topic Weaknesses (Most Failed Questions)</h3>
                  <p className="text-[10px] text-slate-400 mt-0.5">Questions with the highest classroom failure rates across attempts</p>
                </div>
                
                {!analytics?.most_failed_questions?.length ? (
                  <p className="text-center py-6 text-xs text-slate-400">No failed questions logged yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-0.5">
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
            </div>
          )}

          {/* Teacher Direct Hint Intervention Modal (Global) */}
          {stalledModalStudent && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-fade-in">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full p-5 space-y-4 animate-scale-up">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-lg bg-amber-500 text-white flex items-center justify-center">
                      <Send className="h-3.5 w-3.5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm">Send Direct Guidance to Student</h3>
                      <p className="text-[11px] text-slate-500">Injected immediately into student's live Socratic chat</p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setStalledModalStudent(null);
                      setHintSuccess("");
                    }}
                    className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-semibold">Student:</span>
                    <span className="font-bold text-slate-800">{stalledModalStudent.student_email}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-semibold">Worksheet:</span>
                    <span className="text-indigo-600 font-semibold truncate max-w-[240px]">{stalledModalStudent.assignment_title}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 font-semibold block mb-0.5">Question:</span>
                    <p className="text-slate-700 bg-white p-2 rounded border border-slate-100 line-clamp-2">{stalledModalStudent.question_text}</p>
                  </div>
                </div>

                {hintSuccess ? (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{hintSuccess}</span>
                  </div>
                ) : (
                  <form onSubmit={handleSendTeacherHint} className="space-y-3">
                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                        Teacher Guidance Note / Socratic Tip:
                      </label>
                      <textarea
                        rows={3}
                        required
                        placeholder="Type a targeted hint (e.g., 'Remember to check the minus sign in step 2 before dividing')..."
                        value={teacherHintText}
                        onChange={(e) => setTeacherHintText(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl p-3 text-xs focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <SecondaryButton
                        type="button"
                        onClick={() => setStalledModalStudent(null)}
                        className="text-xs py-1.5"
                      >
                        Cancel
                      </SecondaryButton>
                      <PrimaryButton
                        type="submit"
                        disabled={sendingHint || !teacherHintText.trim()}
                        className="text-xs py-1.5 bg-amber-600 hover:bg-amber-700 text-white flex items-center gap-1.5"
                      >
                        {sendingHint ? (
                          <span>Delivering Hint...</span>
                        ) : (
                          <>
                            <Send className="w-3.5 h-3.5" /> Send Hint to Student
                          </>
                        )}
                      </PrimaryButton>
                    </div>
                  </form>
                )}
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

              {/* Enroll Student Modal (Resend Automated Email Dispatch) */}
              {showEnrollModal && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
                  <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4 animate-scale-up">
                    <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                          <UserPlus className="h-4.5 w-4.5" />
                        </div>
                        <div>
                          <h3 className="font-bold text-slate-900 text-sm">Enroll Student to Classroom</h3>
                          <p className="text-[11px] text-slate-500">Student will belong to your workspace & receive login credentials via email</p>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setShowEnrollModal(false);
                          setEnrollResult(null);
                          setEnrollError("");
                        }}
                        className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Resend Integration Notification */}
                    <div className="p-3 bg-indigo-50 border border-indigo-100 rounded-xl text-xs text-indigo-900 flex items-center gap-2">
                      <Mail className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>An automated welcome email with login credentials will be dispatched via <strong>Resend</strong>.</span>
                    </div>

                    {enrollError && (
                      <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{enrollError}</span>
                      </div>
                    )}

                    {enrollResult ? (
                      <div className="space-y-4">
                        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl space-y-2">
                          <div className="flex items-center gap-2 font-bold text-sm text-emerald-800">
                            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                            <span>{enrollResult.message || "Student Enrolled Successfully!"}</span>
                          </div>

                          {enrollResult.temporary_password && (
                            <div className="mt-2 p-3 bg-white border border-emerald-200 rounded-lg text-xs space-y-1">
                              <span className="font-bold text-slate-500 uppercase tracking-wider text-[10px] block">Generated Credentials:</span>
                              <p className="text-slate-700"><strong>Email:</strong> {enrollResult.email}</p>
                              <p className="text-slate-700"><strong>Temporary Password:</strong> <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-indigo-600 font-bold">{enrollResult.temporary_password}</code></p>
                            </div>
                          )}
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                          <PrimaryButton
                            onClick={() => {
                              setShowEnrollModal(false);
                              setEnrollResult(null);
                            }}
                            className="text-xs"
                          >
                            Done
                          </PrimaryButton>
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={handleEnrollStudent} className="space-y-4">
                        {/* Mode Selector */}
                        <div className="flex rounded-xl bg-slate-100 p-1">
                          <button
                            type="button"
                            onClick={() => setEnrollMode("single")}
                            className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                              enrollMode === "single" ? "bg-white text-indigo-600 shadow-xs" : "text-slate-500 hover:text-slate-800"
                            }`}
                          >
                            Single Student
                          </button>
                          <button
                            type="button"
                            onClick={() => setEnrollMode("bulk")}
                            className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                              enrollMode === "bulk" ? "bg-white text-indigo-600 shadow-xs" : "text-slate-500 hover:text-slate-800"
                            }`}
                          >
                            Bulk Paste / CSV
                          </button>
                        </div>

                        {enrollMode === "single" ? (
                          <div className="space-y-3">
                            <div>
                              <label className="text-xs font-semibold text-slate-700 block mb-1">Student Email Address</label>
                              <input
                                type="email"
                                required
                                value={enrollEmail}
                                onChange={(e) => setEnrollEmail(e.target.value)}
                                placeholder="e.g. student@school.org"
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-indigo-500"
                              />
                            </div>
                            <div>
                              <label className="text-xs font-semibold text-slate-700 block mb-1">
                                Temporary Password <span className="font-normal text-slate-400">(Optional — auto-generated if left blank)</span>
                              </label>
                              <input
                                type="text"
                                value={enrollPassword}
                                onChange={(e) => setEnrollPassword(e.target.value)}
                                placeholder="Leave blank to auto-generate"
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-indigo-500"
                              />
                            </div>
                          </div>
                        ) : (
                          <div>
                            <label className="text-xs font-semibold text-slate-700 block mb-1">Student Emails (One per line or comma-separated)</label>
                            <textarea
                              rows={4}
                              required
                              value={enrollBulkText}
                              onChange={(e) => setEnrollBulkText(e.target.value)}
                              placeholder="alex@school.org&#10;sarah@school.org&#10;david@school.org"
                              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-medium text-slate-900 focus:outline-none focus:border-indigo-500 font-mono"
                            />
                            <span className="text-[10px] text-slate-400 mt-1 block">
                              Each student will be enrolled in your classroom and emailed unique login credentials.
                            </span>
                          </div>
                        )}

                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                          <SecondaryButton
                            type="button"
                            onClick={() => setShowEnrollModal(false)}
                            className="text-xs"
                          >
                            Cancel
                          </SecondaryButton>
                          <PrimaryButton
                            type="submit"
                            disabled={enrolling}
                            className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5"
                          >
                            {enrolling ? (
                              <span>Enrolling & Sending Email...</span>
                            ) : (
                              <>
                                <Send className="w-3.5 h-3.5" /> Enroll & Send Credentials
                              </>
                            )}
                          </PrimaryButton>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              )}

              {/* Targeted Remediation Generator Modal */}
              {remediationModalCluster && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
                  <div className="bg-white rounded-2xl p-5 sm:p-6 max-w-lg w-full shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
                    <div className="flex justify-between items-start border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                          <Zap className="w-4 h-4 text-amber-300" />
                        </div>
                        <div>
                          <h3 className="font-bold text-slate-900 text-sm">Generate Targeted Remediation</h3>
                          <p className="text-[11px] text-slate-500">AI-curated 3-question booster worksheet assigned to affected cohort</p>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setRemediationModalCluster(null);
                          setRemediationSuccessMsg("");
                          setRemediationError("");
                        }}
                        className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {remediationSuccessMsg ? (
                      <div className="space-y-4 py-3">
                        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs space-y-2">
                          <div className="flex items-center gap-2 font-bold text-sm text-emerald-800">
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                            Worksheet Created & Assigned!
                          </div>
                          <p className="leading-relaxed text-emerald-800">{remediationSuccessMsg}</p>
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                          <SecondaryButton
                            type="button"
                            onClick={() => {
                              setRemediationModalCluster(null);
                              setRemediationSuccessMsg("");
                            }}
                            className="text-xs"
                          >
                            Close
                          </SecondaryButton>
                          <PrimaryButton
                            type="button"
                            onClick={() => {
                              setRemediationModalCluster(null);
                              setRemediationSuccessMsg("");
                              if (onChangeTab) onChangeTab("assignments");
                            }}
                            className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white"
                          >
                            View in Assignments Tab
                          </PrimaryButton>
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={handleGenerateRemediation} className="space-y-4">
                        {remediationError && (
                          <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{remediationError}</span>
                          </div>
                        )}

                        {/* Misconception Context Summary */}
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2 text-xs">
                          <div>
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Target Misconception</span>
                            <span className="font-bold text-slate-900">{remediationModalCluster.misconception_name}</span>
                          </div>
                          <div>
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Root Cause Flaw</span>
                            <p className="text-slate-600 leading-relaxed mt-0.5">{remediationModalCluster.root_cause}</p>
                          </div>
                        </div>

                        {/* Title & Grade Level Input */}
                        <div className="space-y-3">
                          <div>
                            <label className="text-xs font-semibold text-slate-700 block mb-1">Worksheet Title</label>
                            <input
                              type="text"
                              required
                              value={remediationTitle}
                              onChange={(e) => setRemediationTitle(e.target.value)}
                              placeholder="e.g. Remediation: Sign Rules Booster"
                              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-100"
                            />
                          </div>

                          <div>
                            <label className="text-xs font-semibold text-slate-700 block mb-1">Target Grade Level</label>
                            <select
                              value={remediationGradeLevel}
                              onChange={(e) => setRemediationGradeLevel(e.target.value)}
                              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                            >
                              <option value="Middle School">Middle School</option>
                              <option value="High School">High School</option>
                              <option value="College">College / Undergraduate</option>
                            </select>
                          </div>
                        </div>

                        {/* Student Cohort Selection */}
                        <div className="space-y-2">
                          <div className="flex justify-between items-center">
                            <label className="text-xs font-semibold text-slate-700">
                              Assigned Student Cohort ({selectedCohort.length} selected)
                            </label>
                            <div className="flex gap-2 text-[10px]">
                              <button
                                type="button"
                                onClick={handleSelectAllCohort}
                                className="text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
                              >
                                Select All
                              </button>
                              <span className="text-slate-300">|</span>
                              <button
                                type="button"
                                onClick={handleDeselectAllCohort}
                                className="text-slate-500 hover:text-slate-700 cursor-pointer"
                              >
                                Clear
                              </button>
                            </div>
                          </div>

                          <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 max-h-36 overflow-y-auto space-y-1.5">
                            {remediationModalCluster.affected_students && remediationModalCluster.affected_students.length > 0 ? (
                              remediationModalCluster.affected_students.map((email) => {
                                const isChecked = selectedCohort.includes(email);
                                return (
                                  <label
                                    key={email}
                                    className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                                      isChecked ? "bg-indigo-50/80 text-indigo-900 font-semibold" : "hover:bg-slate-100 text-slate-700"
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      onChange={() => handleToggleCohortStudent(email)}
                                      className="rounded text-indigo-600 focus:ring-indigo-500 h-3.5 w-3.5"
                                    />
                                    <span className="truncate">{email}</span>
                                  </label>
                                );
                              })
                            ) : (
                              <p className="text-[11px] text-slate-400 text-center py-2">No students currently linked to this cluster.</p>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400 block">
                            Only checked students will see this remediation worksheet in their practice portal.
                          </span>
                        </div>

                        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                          <SecondaryButton
                            type="button"
                            onClick={() => {
                              setRemediationModalCluster(null);
                              setRemediationError("");
                            }}
                            className="text-xs"
                          >
                            Cancel
                          </SecondaryButton>
                          <PrimaryButton
                            type="submit"
                            disabled={generatingRemediation || selectedCohort.length === 0}
                            className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5"
                          >
                            {generatingRemediation ? (
                              <span>Synthesizing Questions with AI...</span>
                            ) : (
                              <>
                                <Zap className="w-3.5 h-3.5 text-amber-300" /> Generate & Assign Cohort
                              </>
                            )}
                          </PrimaryButton>
                        </div>
                      </form>
                    )}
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
