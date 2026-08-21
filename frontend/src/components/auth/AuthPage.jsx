import React, { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import { GraduationCap, Mail, Lock, Shield, Sparkles, AlertCircle, ArrowLeft } from "lucide-react";
import { Card } from "../ui/Card";
import { PrimaryButton } from "../ui/Button";

export function AuthPage({ initialMode = "login", initialRole = "WorkspaceStudent", onBackToHome }) {
  const { login, register } = useAuth();
  const [isLogin, setIsLogin] = useState(initialMode === "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState(initialRole);
  const [workspaceId, setWorkspaceId] = useState("");
  const [workspaces, setWorkspaces] = useState([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setIsLogin(initialMode === "login");
  }, [initialMode]);

  useEffect(() => {
    if (initialRole) {
      setRole(initialRole);
    }
  }, [initialRole]);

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
    <div className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center relative overflow-hidden px-4">
      {/* Background gradients */}
      <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] rounded-full bg-blue-100/40 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[600px] h-[600px] rounded-full bg-indigo-100/40 blur-[120px] pointer-events-none" />

      <div className="w-full max-w-md z-10">
        {onBackToHome && (
          <button
            onClick={onBackToHome}
            className="flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-6 transition-colors group cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4 group-hover:-translate-x-1 transition-transform text-blue-600" />
            <span>Back to Home</span>
          </button>
        )}

        <div className="flex flex-col items-center mb-8">
          <div className="h-12 w-12 rounded-2xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-200 mb-4">
            <GraduationCap className="h-7 w-7 text-white" strokeWidth={2.2} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>
            SocraticMind<em className="not-italic text-blue-600">.</em>
          </h1>
          <p className="text-slate-500 text-sm mt-1.5 text-center">
            Asynchronous Multi-Tenant Socratic Learning Engine
          </p>
        </div>

        <Card className="bg-white border border-slate-200 p-6 rounded-2xl shadow-lg relative">
          <div className="flex bg-slate-100 rounded-xl p-1 mb-6 border border-slate-200">
            <button
              onClick={() => {
                setIsLogin(true);
                setError("");
              }}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all duration-200 cursor-pointer ${
                isLogin
                  ? "bg-white text-blue-700 shadow-sm border border-slate-200"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => {
                setIsLogin(false);
                setError("");
              }}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all duration-200 cursor-pointer ${
                !isLogin
                  ? "bg-white text-blue-700 shadow-sm border border-slate-200"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              Register
            </button>
          </div>

          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl p-3 mb-4">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-xl p-3 mb-4">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  placeholder="name@school.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-white border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 rounded-xl pl-11 pr-4 py-3 text-sm placeholder:text-slate-400 focus:outline-none transition-all duration-200 text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-white border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 rounded-xl pl-11 pr-4 py-3 text-sm placeholder:text-slate-400 focus:outline-none transition-all duration-200 text-slate-900"
                />
              </div>
            </div>

            {!isLogin && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    System Role
                  </label>
                  <div className="relative">
                    <Shield className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                    <select
                      value={role}
                      onChange={(e) => {
                        setRole(e.target.value);
                        setWorkspaceId("");
                      }}
                      className="w-full bg-white border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 rounded-xl pl-11 pr-4 py-3 text-sm focus:outline-none transition-all duration-200 text-slate-900 appearance-none"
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
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                      Select Workspace / School
                    </label>
                    <select
                      value={workspaceId}
                      onChange={(e) => setWorkspaceId(e.target.value)}
                      className="w-full bg-white border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 rounded-xl px-4 py-3 text-sm focus:outline-none transition-all duration-200 text-slate-900"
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
              className="w-full py-3 mt-4"
            >
              {loading ? "Processing..." : isLogin ? "Access Dashboard" : "Register Profile"}
            </PrimaryButton>
          </form>

          {/* Divider */}
          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-3 text-slate-400 font-bold tracking-wider text-[10px]">
                or continue with
              </span>
            </div>
          </div>

          {/* Google Sign In Button */}
          <button
            type="button"
            disabled={loading}
            onClick={async () => {
              setError("");
              setLoading(true);
              try {
                // Prompt user for Google Account email for instant sign-in
                const googleEmail = window.prompt("Enter your Google Account email to sign in:", email || "student@gmail.com");
                if (!googleEmail || !googleEmail.includes("@")) {
                  setLoading(false);
                  return;
                }
                await googleLogin(googleEmail.trim(), role, workspaceId || null);
              } catch (err) {
                console.error("Google login failed:", err);
                setError(err.message || "Google authentication failed");
              } finally {
                setLoading(false);
              }
            }}
            className="w-full flex items-center justify-center gap-3 py-2.5 px-4 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 shadow-xs transition-all duration-150 hover:border-slate-400 cursor-pointer"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>Sign in with Google</span>
          </button>
        </Card>
      </div>
    </div>
  );
}

