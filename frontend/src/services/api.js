const rawBaseUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost:8005/api/v1";
const cleanBaseUrl = rawBaseUrl.replace(/\/+$/, "");
const API_BASE_URL = cleanBaseUrl.endsWith("/api/v1") ? cleanBaseUrl : `${cleanBaseUrl}/api/v1`;

const getHeaders = (isMultipart = false) => {
  const token = localStorage.getItem("token");
  const headers = {};
  if (!isMultipart) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
};

const formatApiError = (error) => {
  if (!error) return "Unknown error";
  if (typeof error.detail === "string") {
    return error.detail;
  }
  if (Array.isArray(error.detail)) {
    return error.detail
      .map((err) => {
        const field = err.loc ? err.loc[err.loc.length - 1] : "field";
        return `${field}: ${err.msg}`;
      })
      .join(", ");
  }
  if (error.detail && typeof error.detail === "object") {
    return JSON.stringify(error.detail);
  }
  return error.message || JSON.stringify(error);
};

export const api = {
  auth: {
    login: async (email, password) => {
      console.log("[API] Logging in with email:", email);
      
      const formData = new URLSearchParams();
      formData.append("username", email);
      formData.append("password", password);

      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: formData.toString(),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        const formatted = formatApiError(error);
        console.error("[API] Login failed:", formatted, error);
        throw new Error(formatted || "Invalid login credentials");
      }
      return res.json();
    },

    register: async (email, password, role, workspaceId = null) => {
      const sanitizedWorkspaceId = (workspaceId && typeof workspaceId === "string" && workspaceId.trim() !== "") ? workspaceId : null;
      console.log("[API] Registering user:", {
        email,
        passwordLength: password ? password.length : 0,
        role,
        workspace_id: sanitizedWorkspaceId
      });

      const res = await fetch(`${API_BASE_URL}/auth/register`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          email,
          password,
          role,
          workspace_id: sanitizedWorkspaceId,
        }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        const formatted = formatApiError(error);
        console.error("[API] Registration failed:", formatted, error);
        throw new Error(formatted || "Registration failed");
      }
      return res.json();
    },

    googleAuth: async (credential, role = "WorkspaceStudent", workspaceId = null) => {
      const sanitizedWorkspaceId = (workspaceId && typeof workspaceId === "string" && workspaceId.trim() !== "") ? workspaceId : null;
      const res = await fetch(`${API_BASE_URL}/auth/google`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          credential,
          role,
          workspace_id: sanitizedWorkspaceId,
        }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        const formatted = formatApiError(error);
        throw new Error(formatted || "Google authentication failed");
      }
      return res.json();
    },

    getMe: async () => {
      const res = await fetch(`${API_BASE_URL}/auth/me`, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to fetch user profile");
      return res.json();
    },
  },

  workspaces: {
    list: async () => {
      const res = await fetch(`${API_BASE_URL}/workspaces`, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to list workspaces");
      return res.json();
    },

    get: async (workspaceId) => {
      const res = await fetch(`${API_BASE_URL}/workspaces/${workspaceId}`, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to get workspace");
      return res.json();
    },

    listPublic: async () => {
      const res = await fetch(`${API_BASE_URL}/workspaces/public`, {
        method: "GET",
      });
      if (!res.ok) throw new Error("Failed to list public workspaces");
      return res.json();
    },


    create: async (name, tierId) => {
      const res = await fetch(`${API_BASE_URL}/workspaces`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ name, tier_id: tierId }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || "Failed to create workspace");
      }
      return res.json();
    },

    updateStatus: async (workspaceId, status) => {
      const res = await fetch(`${API_BASE_URL}/workspaces/${workspaceId}/status?status=${status}`, {
        method: "PUT",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to update workspace status");
      return res.json();
    },

    listTiers: async () => {
      const res = await fetch(`${API_BASE_URL}/workspaces/tiers`, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to list subscription tiers");
      return res.json();
    },

    createTier: async (name, maxStudents, monthlyPrice) => {
      const res = await fetch(`${API_BASE_URL}/workspaces/tiers`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ name, max_students: maxStudents, monthly_price: monthlyPrice }),
      });
      if (!res.ok) throw new Error("Failed to create subscription tier");
      return res.json();
    },

    getUsers: async (workspaceId) => {
      const res = await fetch(`${API_BASE_URL}/workspaces/${workspaceId}/users`, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to fetch workspace users");
      return res.json();
    },

    updateUser: async (workspaceId, userId, updateData) => {
      const res = await fetch(`${API_BASE_URL}/workspaces/${workspaceId}/users/${userId}`, {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify(updateData),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || "Failed to update user");
      }
      return res.json();
    },

    deleteUser: async (workspaceId, userId) => {
      const res = await fetch(`${API_BASE_URL}/workspaces/${workspaceId}/users/${userId}`, {
        method: "DELETE",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to delete user");
      return true;
    },

    getAnalytics: async () => {
      const res = await fetch(`${API_BASE_URL}/workspaces/analytics`, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to fetch workspace analytics");
      return res.json();
    },

    getStudentCredits: async () => {
      const res = await fetch(`${API_BASE_URL}/workspaces/student-credits`, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to fetch student API credit details");
      return res.json();
    },

    updateStudentCreditLimit: async (userId, creditLimitUsd, resetUsage = false) => {
      const res = await fetch(`${API_BASE_URL}/workspaces/users/${userId}/credit-limit`, {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify({
          credit_limit_usd: parseFloat(creditLimitUsd),
          reset_usage: resetUsage,
        }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || "Failed to update student credit limit");
      }
      return res.json();
    },

    inviteStudent: async (email, temporaryPassword = null) => {
      const res = await fetch(`${API_BASE_URL}/workspaces/invite-student`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          email,
          temporary_password: temporaryPassword || null,
        }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(formatApiError(error) || "Failed to invite student");
      }
      return res.json();
    },

    bulkInviteStudents: async (emails = []) => {
      const res = await fetch(`${API_BASE_URL}/workspaces/bulk-invite-students`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          emails,
        }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(formatApiError(error) || "Failed to bulk invite students");
      }
      return res.json();
    },

    inviteUser: async (email, role, workspaceId, temporaryPassword = null) => {
      const res = await fetch(`${API_BASE_URL}/workspaces/invite-user`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          email,
          role,
          workspace_id: workspaceId,
          temporary_password: temporaryPassword || null,
        }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(formatApiError(error) || "Failed to invite user");
      }
      return res.json();
    },
  },

  assignments: {
    list: async () => {
      const res = await fetch(`${API_BASE_URL}/assignments`, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to list assignments");
      return res.json();
    },

    get: async (id) => {
      const res = await fetch(`${API_BASE_URL}/assignments/${id}`, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to get assignment details");
      return res.json();
    },

    create: async (title, feedbackMode, aiRigor, isPublished, questions = []) => {
      const res = await fetch(`${API_BASE_URL}/assignments`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          title,
          feedback_mode: feedbackMode,
          ai_rigor: aiRigor,
          is_published: isPublished,
          questions,
        }),
      });
      if (!res.ok) throw new Error("Failed to create assignment");
      return res.json();
    },

    generate: async (topic, title, gradeLevel = "High School", difficulty = "Medium", numQuestions = 3, feedbackMode = "INSTANT_SOCRATIC", aiRigor = "COACHING", questionType = "AUTO") => {
      const res = await fetch(`${API_BASE_URL}/assignments/generate`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          topic,
          title,
          grade_level: gradeLevel,
          difficulty,
          num_questions: parseInt(numQuestions, 10),
          feedback_mode: feedbackMode,
          ai_rigor: aiRigor,
          question_type: questionType,
        }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || "Failed to generate AI assignment");
      }
      return res.json();
    },

    recognizeScratchpad: async (imageBase64) => {
      const res = await fetch(`${API_BASE_URL}/assignments/scratchpad/recognize-math`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ image_base64: imageBase64 }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || "Failed to recognize handwriting from scratchpad");
      }
      return res.json();
    },



    uploadPdf: async (title, file, feedbackMode = "INSTANT_SOCRATIC", aiRigor = "COACHING", questionType = "AUTO") => {
      const formData = new FormData();
      formData.append("file", file);

      // Append query parameters to endpoint URL
      const url = new URL(`${API_BASE_URL}/assignments/upload-pdf`);
      url.searchParams.append("title", title);
      url.searchParams.append("feedback_mode", feedbackMode);
      url.searchParams.append("ai_rigor", aiRigor);
      url.searchParams.append("question_type", questionType);

      const res = await fetch(url.toString(), {
        method: "POST",
        headers: getHeaders(true), // Is Multipart
        body: formData,
      });
      if (!res.ok) throw new Error("Failed to parse and upload assignment PDF");
      return res.json();
    },

    submit: async (assignmentId, questionId, submittedAnswer) => {
      const res = await fetch(
        `${API_BASE_URL}/assignments/${assignmentId}/submit/${questionId}`,
        {
          method: "POST",
          headers: getHeaders(),
          body: JSON.stringify({ submitted_answer: submittedAnswer }),
        }
      );
      if (!res.ok) throw new Error("Failed to submit attempt");
      return res.json();
    },

    getTeacherDashboardAnalytics: async (assignmentId = null) => {
      let url = `${API_BASE_URL}/assignments/teacher/dashboard-analytics`;
      if (assignmentId && assignmentId !== "ALL") {
        url += `?assignment_id=${encodeURIComponent(assignmentId)}`;
      }
      const res = await fetch(url, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to load teacher dashboard analytics");
      return res.json();
    },

    getMisconceptions: async (assignmentId = null) => {
      let url = `${API_BASE_URL}/assignments/teacher/misconceptions`;
      if (assignmentId && assignmentId !== "ALL") {
        url += `?assignment_id=${encodeURIComponent(assignmentId)}`;
      }
      const res = await fetch(url, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to load classwide misconceptions");
      return res.json();
    },

    getStudentProgressSummary: async () => {
      const res = await fetch(`${API_BASE_URL}/assignments/student/progress-summary`, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) {
        if (res.status === 401) {
          console.warn("[API] User session unauthenticated or expired.");
          return null;
        }
        throw new Error("Failed to load student progress summary");
      }
      return res.json();
    },

    generateRemediation: async (misconceptionName, rootCause, contextQuestion, recommendedRemediation, targetStudentEmails = [], title = null, gradeLevel = "High School") => {
      const res = await fetch(`${API_BASE_URL}/assignments/remediation/generate`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          misconception_name: misconceptionName,
          root_cause: rootCause,
          context_question: contextQuestion,
          recommended_remediation: recommendedRemediation,
          target_student_emails: targetStudentEmails,
          title: title,
          grade_level: gradeLevel,
        }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(formatApiError(error) || "Failed to generate targeted remediation worksheet");
      }
      return res.json();
    },

    getStudentStudyGuide: async (assignmentId = null, forceRefresh = false) => {
      let url = `${API_BASE_URL}/assignments/student/study-guide`;
      const params = new URLSearchParams();
      if (assignmentId && assignmentId !== "ALL") {
        params.append("assignment_id", assignmentId);
      }
      if (forceRefresh) {
        params.append("force_refresh", "true");
      }
      const qs = params.toString() ? `?${params.toString()}` : "";
      const res = await fetch(`${url}${qs}`, {
        method: "POST",
        headers: getHeaders(),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(formatApiError(error) || "Failed to generate personalized study guide");
      }
      return res.json();
    },

    listSavedStudyGuides: async () => {
      const res = await fetch(`${API_BASE_URL}/assignments/student/study-guides`, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to load saved study guides");
      return res.json();
    },

    getSavedStudyGuide: async (guideId) => {
      const res = await fetch(`${API_BASE_URL}/assignments/student/study-guides/${guideId}`, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to load study guide details");
      return res.json();
    },

    deleteSavedStudyGuide: async (guideId) => {
      const res = await fetch(`${API_BASE_URL}/assignments/student/study-guides/${guideId}`, {
        method: "DELETE",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to delete study guide");
      return res.json();
    },
  },

  socratic: {
    getChatState: async (submissionId) => {
      const res = await fetch(`${API_BASE_URL}/socratic/chat-state/${submissionId}`, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to load chat history");
      return res.json();
    },

    sendTeacherIntervention: async (submissionId, teacherMessage) => {
      const res = await fetch(`${API_BASE_URL}/socratic/teacher-intervention`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          submission_id: submissionId,
          teacher_message: teacherMessage,
        }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.detail || "Failed to send teacher intervention");
      }
      return res.json();
    },

    chatStream: async (submissionId, message, onChunk, onDone) => {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_BASE_URL}/socratic/chat-stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify({ submission_id: submissionId, message }),
      });

      if (!res.ok) throw new Error("Socratic tutor connection error");

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          // SSE events are separated by double newline
          const events = buffer.split("\n\n");
          // Keep the last part if it is incomplete
          buffer = events.pop() || "";

          for (const event of events) {
            if (event.startsWith("data: ")) {
              const text = event.substring(6);
              if (text) onChunk(text);
            }
          }
        }
        if (onDone) onDone();
      } catch (err) {
        console.error("Stream parsing error: ", err);
        throw err;
      }
    },
  },

  trainer: {
    getProfile: async () => {
      const res = await fetch(`${API_BASE_URL}/trainer/profile`, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to load trainer profile");
      return res.json();
    },

    updateProfile: async (data) => {
      const res = await fetch(`${API_BASE_URL}/trainer/profile`, {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(formatApiError(error) || "Failed to update trainer profile");
      }
      return res.json();
    },

    getMasteryMatrix: async () => {
      const res = await fetch(`${API_BASE_URL}/trainer/mastery-matrix`, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to load concept mastery matrix");
      return res.json();
    },

    getMemories: async () => {
      const res = await fetch(`${API_BASE_URL}/trainer/memories`, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to load cognitive blindspots");
      return res.json();
    },

    toggleMemory: async (logId, isActive) => {
      const res = await fetch(`${API_BASE_URL}/trainer/memories/${logId}/toggle`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ is_active: isActive }),
      });
      if (!res.ok) throw new Error("Failed to toggle cognitive memory log");
      return res.json();
    },

    getDailyWorkout: async () => {
      const res = await fetch(`${API_BASE_URL}/trainer/daily-workout`, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to load daily cognitive workout");
      return res.json();
    },

    generateDailyWorkout: async () => {
      const res = await fetch(`${API_BASE_URL}/trainer/daily-workout/generate`, {
        method: "POST",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to generate new daily workout");
      return res.json();
    },

    completeWorkoutStep: async (stepType, isCorrect = true, submittedAnswer = "") => {
      const res = await fetch(`${API_BASE_URL}/trainer/daily-workout/step`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          step_type: stepType,
          is_correct: isCorrect,
          submitted_answer: submittedAnswer,
        }),
      });
      if (!res.ok) throw new Error("Failed to record workout step progress");
      return res.json();
    },

    startFeynman: async (conceptTopic, aiStudentPersona = "Curious Beginner") => {
      const res = await fetch(`${API_BASE_URL}/trainer/feynman/start`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          concept_topic: conceptTopic,
          ai_student_persona: aiStudentPersona,
        }),
      });
      if (!res.ok) throw new Error("Failed to start Teach-the-AI session");
      return res.json();
    },

    chatFeynman: async (sessionId, message) => {
      const res = await fetch(`${API_BASE_URL}/trainer/feynman/chat`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          session_id: sessionId,
          message: message,
        }),
      });
      if (!res.ok) throw new Error("Failed to send explanation to AI student");
      return res.json();
    },

    getReadiness: async () => {
      const res = await fetch(`${API_BASE_URL}/trainer/readiness`, {
        method: "GET",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed to load exam readiness forecast");
      return res.json();
    },
  },
};

