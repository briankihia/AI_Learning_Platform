import React, { useState, useEffect } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { TopNav } from "./components/layout/TopNav";
import { AuthPage } from "./components/auth/AuthPage";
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
  TrendingUp
} from "lucide-react";

const tabsByRole = {
  SuperAdmin: [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    { key: "workspaces", label: "Workspaces", icon: Building2 },
    { key: "analytics", label: "Usage Analytics", icon: TrendingUp },
    { key: "tiers", label: "Subscription Tiers", icon: DollarSign },
  ],
  Teacher: [
    { key: "assignments", label: "Assignments", icon: FileText },
    { key: "submissions", label: "Student Submissions", icon: Users },
    { key: "credits", label: "AI Credits & Tokens", icon: DollarSign },
  ],
  WorkspaceStudent: [
    { key: "assignment", label: "Active Practice", icon: FileText },
    { key: "progress", label: "Progress Summary", icon: ListChecks },
  ],
  IndividualStudent: [
    { key: "upload", label: "Upload worksheet", icon: Upload },
    { key: "vault", label: "Practice vault", icon: FolderOpen },
    { key: "analytics", label: "Learning Analytics", icon: TrendingUp },
  ],
};

function DashboardContainer() {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState("");

  const roleTabs = user ? (tabsByRole[user.role] || []) : [];

  useEffect(() => {
    if (user?.role && roleTabs.length > 0) {
      setActiveTab(roleTabs[0].key);
    }
  }, [user?.role]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-100">
        <div className="h-8 w-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-sm font-medium text-slate-400">Verifying session context...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <div className="h-screen bg-slate-50 text-slate-900 antialiased flex flex-col overflow-hidden">
      <TopNav />
      
      <div className="max-w-7xl w-full mx-auto px-6 py-6 flex flex-col md:flex-row gap-6 flex-grow min-h-0 overflow-hidden">
        {/* Left Side Panel (Sidebar - Pinned) */}
        <aside className="w-full md:w-64 flex-shrink-0 h-full flex flex-col">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 space-y-1 shadow-xs max-h-full overflow-y-auto">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-3.5 block mb-2">
              Dashboard Navigation
            </span>
            {roleTabs.map((t) => {
              const Icon = t.icon;
              const isActive = t.key === activeTab;
              return (
                <button
                  key={t.key}
                  onClick={() => setActiveTab(t.key)}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-semibold transition-all duration-200 text-left ${
                    isActive
                      ? "bg-indigo-50 text-indigo-700 shadow-xs"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                  }`}
                >
                  {Icon && <Icon className="h-4 w-4" />}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Content Area (Scrolls independently) */}
        <main className="flex-grow min-w-0 h-full overflow-y-auto pr-1">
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
