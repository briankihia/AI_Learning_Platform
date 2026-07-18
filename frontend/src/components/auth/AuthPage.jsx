import React, { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import { GraduationCap, Mail, Lock, Shield, Sparkles, AlertCircle } from "lucide-react";
import { Card } from "../ui/Card";
import { PrimaryButton } from "../ui/Button";

export function AuthPage() {
  const { login, register } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("WorkspaceStudent");
  const [workspaceId, setWorkspaceId] = useState("");
  const [workspaces, setWorkspaces] = useState([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  // Fetch workspaces for registration dropdown
  useEffect(() => {
    async function loadWorkspaces() {
      try {
        const list = await api.workspaces.listPublic().catch(() => []);
        setWorkspaces(list);
      } catch (err) {
        console.error("Failed to load workspaces for selector: ", err);
      }
    }
    if (!isLogin) {
      loadWorkspaces();
    }
  }, [isLogin]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      if (isLogin) {
        await login(email, password);
      } else {
        await register(email, password, role, workspaceId || null);
        setSuccess("Registration successful! You can now log in.");
        setIsLogin(true);
        setPassword("");
      }
    } catch (err) {
      console.error("AuthPage action failed:", err);
      setError(err.message || "An error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };


  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center relative overflow-hidden px-4">
      {/* Background gradients */}
      <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] rounded-full bg-indigo-900/20 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[600px] h-[600px] rounded-full bg-violet-900/20 blur-[120px] pointer-events-none" />

      <div className="w-full max-w-md z-10">
        <div className="flex flex-col items-center mb-8">
          <div className="h-12 w-12 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/30 mb-4 animate-pulse">
            <GraduationCap className="h-7 w-7 text-white" strokeWidth={2.2} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-white via-slate-200 to-indigo-300 bg-clip-text text-transparent">
            SocraticMind AI
          </h1>
          <p className="text-slate-400 text-sm mt-1.5 text-center">
            Asynchronous multi-tenant Socratic Tutoring Engine
          </p>
        </div>

        <Card className="bg-slate-900/60 backdrop-blur-xl border border-slate-800 p-6 rounded-2xl shadow-2xl relative">
          <div className="flex bg-slate-950/80 rounded-xl p-1 mb-6 border border-slate-800">
            <button
              onClick={() => {
                setIsLogin(true);
                setError("");
              }}
              className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all duration-200 ${
                isLogin
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/10"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => {
                setIsLogin(false);
                setError("");
              }}
              className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all duration-200 ${
                !isLogin
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/10"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Register
            </button>
          </div>

          {error && (
            <div className="flex items-center gap-2 bg-red-950/50 border border-red-800/80 text-red-300 text-xs rounded-xl p-3 mb-4">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 bg-emerald-950/50 border border-emerald-800/80 text-emerald-300 text-xs rounded-xl p-3 mb-4">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 h-4.5 w-4.5 text-slate-500" />
                <input
                  type="email"
                  required
                  placeholder="name@school.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl pl-11 pr-4 py-3 text-sm placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-all duration-200 text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3.5 h-4.5 w-4.5 text-slate-500" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl pl-11 pr-4 py-3 text-sm placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-all duration-200 text-slate-100"
                />
              </div>
            </div>

            {!isLogin && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                    System Role
                  </label>
                  <div className="relative">
                    <Shield className="absolute left-3.5 top-3.5 h-4.5 w-4.5 text-slate-500" />
                    <select
                      value={role}
                      onChange={(e) => {
                        setRole(e.target.value);
                        setWorkspaceId("");
                      }}
                      className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl pl-11 pr-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-all duration-200 text-slate-100 appearance-none"
                    >
                      <option value="WorkspaceStudent">Student (School Workspace)</option>
                      <option value="Teacher">Teacher (Class Manager)</option>
                      <option value="IndividualStudent">Individual Student (Self-Guided)</option>
                      <option value="SuperAdmin">Super Admin (System Tier Manager)</option>
                    </select>
                  </div>
                </div>

                {(role === "WorkspaceStudent" || role === "Teacher") && workspaces.length > 0 && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                      Select Workspace / School
                    </label>
                    <select
                      value={workspaceId}
                      onChange={(e) => setWorkspaceId(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-all duration-200 text-slate-100"
                    >
                      <option value="">-- Select Workspace --</option>
                      {workspaces.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                    {workspaceId === "" && role === "Teacher" && (
                      <p className="text-[10px] text-slate-400 mt-1">
                        * You can also register without a workspace. You will be able to create one inside.
                      </p>
                    )}
                  </div>
                )}
              </>
            )}

            <PrimaryButton
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-medium shadow-lg shadow-indigo-600/20 text-sm mt-4 transition-all duration-200"
            >
              {loading ? "Processing..." : isLogin ? "Access Dashboard" : "Register Profile"}
            </PrimaryButton>
          </form>
        </Card>
      </div>
    </div>
  );
}
