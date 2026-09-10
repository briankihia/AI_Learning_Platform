import React, { useState, useEffect } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { TopNav } from "./components/layout/TopNav";
import { AuthPage } from "./components/auth/AuthPage";
import { LandingPage } from "./components/landing/LandingPage";
import { SuperAdminDashboard } from "./components/portals/SuperAdminDashboard";
import { TeacherWorkspace } from "./components/portals/TeacherWorkspace";
import { StudentPortal } from "./components/portals/StudentPortal";
import { SelfGuidedPortal } from "./components/portals/SelfGuidedPortal";
import {
  LayoutDashboard,
  Building2,
  DollarSign,
  FileText,
  Users,
  ListChecks,
  Upload,
  FolderOpen,
  TrendingUp,
  GraduationCap,
  X,
  Radio,
  Lightbulb,
  Flame,
  BrainCircuit,
  Zap
} from "lucide-react";

const tabsByRole = {
  SuperAdmin: [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    { key: "workspaces", label: "Workspaces", icon: Building2 },
    { key: "analytics", label: "Usage Analytics", icon: TrendingUp },
    { key: "tiers", label: "Subscription Tiers", icon: DollarSign },
  ],
  Teacher: [
    { key: "assignments", label: "Assignments & Keys", icon: FileText },
    { key: "live_monitor", label: "Live Activity & Stalls", icon: Radio },
    { key: "roster", label: "Student Progress & Roster", icon: Users },
    { key: "misconceptions", label: "Misconception Insights", icon: Lightbulb },
    { key: "credits", label: "AI Credits & Tokens", icon: DollarSign },
  ],
  WorkspaceStudent: [
    { key: "trainer", label: "AI Personal Trainer", icon: Flame },
    { key: "assignment", label: "Active Practice", icon: FileText },
    { key: "progress", label: "Progress Summary", icon: ListChecks },
  ],
  IndividualStudent: [
    { key: "trainer", label: "AI Personal Trainer", icon: Flame },
    { key: "upload", label: "Upload worksheet", icon: Upload },
    { key: "vault", label: "Practice vault", icon: FolderOpen },
    { key: "analytics", label: "Learning Analytics", icon: TrendingUp },
  ],
};

function DashboardContainer() {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [unauthView, setUnauthView] = useState("landing"); // 'landing' | 'auth'
  const [authMode, setAuthMode] = useState("login"); // 'login' | 'register'
  const [authRole, setAuthRole] = useState("WorkspaceStudent");

  const roleTabs = user ? (tabsByRole[user.role] || []) : [];

  useEffect(() => {
    if (user?.role && roleTabs.length > 0) {
      setActiveTab(roleTabs[0].key);
    }
  }, [user?.role]);

  const handleNavigateToAuth = (mode = "login", role = "WorkspaceStudent") => {
    setAuthMode(mode);
    if (role) setAuthRole(role);
    setUnauthView("auth");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center text-slate-700">
        <div className="h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-sm font-medium text-slate-500">Verifying session context...</p>
      </div>
    );
  }

  if (!user) {
    if (unauthView === "auth") {
      return (
        <AuthPage
          initialMode={authMode}
          initialRole={authRole}
          onBackToHome={() => setUnauthView("landing")}
        />
      );
    }
    return <LandingPage onNavigateToAuth={handleNavigateToAuth} />;
  }

  return (
    <div className="min-h-screen md:h-screen bg-slate-50 text-slate-900 antialiased flex flex-col md:overflow-hidden relative">
      <TopNav
        onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
        isMobileMenuOpen={mobileMenuOpen}
      />

      {/* Mobile Slide-Over Collapsible Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex animate-fade-in">
          {/* Dark Backdrop Overlay */}
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />

          {/* Drawer Panel */}
          <div className="relative w-72 max-w-[85vw] bg-white h-full shadow-2xl flex flex-col p-4 z-10 border-r border-slate-200 animate-slide-in-left">
            <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-xs">
                  <GraduationCap className="h-4.5 w-4.5" />
                </div>
                <span className="font-bold text-base text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>
                  SocraticMind<em className="not-italic text-blue-600">.</em>
                </span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Close Navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-3 py-2 block font-mono" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
              Menu Navigation
            </span>

            <div className="space-y-1 overflow-y-auto flex-1 py-1">
              {roleTabs.map((t) => {
                const Icon = t.icon;
                const isActive = t.key === activeTab;
                return (
                  <button
                    key={t.key}
                    onClick={() => {
                      setActiveTab(t.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-semibold transition-all duration-200 text-left cursor-pointer ${
                      isActive
                        ? "bg-blue-50 text-blue-700 border border-blue-200 shadow-xs"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent"
                    }`}
                  >
                    {Icon && <Icon className="h-4 w-4 shrink-0" />}
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-100 mt-auto">
              <div className="px-3 py-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Account</p>
                <p className="text-xs font-semibold text-slate-800 truncate mt-0.5">{user.email}</p>
                <p className="text-[11px] text-blue-600 font-medium mt-0.5">{user.role}</p>
              </div>
            </div>
          </div>
        </div>
      )}
      
      <div className="max-w-7xl w-full mx-auto px-3 sm:px-6 py-3 sm:py-6 flex flex-col md:flex-row gap-4 sm:gap-6 flex-grow min-h-0 md:overflow-hidden">
        {/* Left Side Panel (Pinned vertical sidebar on desktop md+, hidden on mobile in favor of the collapsible drawer) */}
        <aside className="hidden md:flex w-64 flex-shrink-0 h-full flex-col">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm max-h-full overflow-y-auto w-full">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-3.5 mb-2 block font-mono" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
              Dashboard Navigation
            </span>
            <div className="space-y-1">
              {roleTabs.map((t) => {
                const Icon = t.icon;
                const isActive = t.key === activeTab;
                return (
                  <button
                    key={t.key}
                    onClick={() => setActiveTab(t.key)}
                    className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-semibold transition-all duration-200 text-left cursor-pointer ${
                      isActive
                        ? "bg-blue-50 text-blue-700 border border-blue-200 shadow-xs"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent"
                    }`}
                  >
                    {Icon && <Icon className="h-4 w-4 shrink-0" />}
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Right Content Area (Scrolls naturally on mobile, independently on desktop) */}
        <main className="flex-grow min-w-0 md:h-full md:overflow-y-auto md:pr-1 pb-8 md:pb-0">
          {user.role === "SuperAdmin" && (
            <SuperAdminDashboard tab={activeTab} onChangeTab={setActiveTab} />
          )}
          {user.role === "Teacher" && (
            <TeacherWorkspace tab={activeTab} onChangeTab={setActiveTab} />
          )}
          {user.role === "WorkspaceStudent" && (
            <StudentPortal tab={activeTab} onChangeTab={setActiveTab} />
          )}
          {user.role === "IndividualStudent" && (
            <SelfGuidedPortal tab={activeTab} onChangeTab={setActiveTab} />
          )}
        </main>
      </div>
    </div>
  );
}



export default function App() {
  return (
    <AuthProvider>
      <DashboardContainer />
    </AuthProvider>
  );
}

