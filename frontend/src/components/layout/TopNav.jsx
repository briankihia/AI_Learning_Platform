import React, { useState } from "react";
import { GraduationCap, LogOut, User, School, Sparkles } from "lucide-react";
import { useAuth } from "../../context/AuthContext";

export const TopNav = () => {
  const { user, logout, workspaceName } = useAuth();
  const [open, setOpen] = useState(false);

  if (!user) return null;

  const getRoleLabel = (role) => {
    switch (role) {
      case "SuperAdmin":
        return "Super Admin";
      case "Teacher":
        return "Teacher Portal";
      case "WorkspaceStudent":
        return "Student";
      case "IndividualStudent":
        return "Independent";
      default:
        return role;
    }
  };

  const getRoleColor = (role) => {
    switch (role) {
      case "SuperAdmin":
        return "bg-rose-50 border-rose-200 text-rose-700";
      case "Teacher":
        return "bg-violet-50 border-violet-200 text-violet-700";
      case "WorkspaceStudent":
        return "bg-indigo-50 border-indigo-200 text-indigo-700";
      case "IndividualStudent":
        return "bg-amber-50 border-amber-200 text-amber-700";
      default:
        return "bg-slate-50 border-slate-200 text-slate-700";
    }
  };

  return (
    <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-200/80 shadow-sm">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-sm shadow-indigo-500/20">
            <GraduationCap className="h-5 w-5 text-white" strokeWidth={2.2} />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-900 tracking-tight text-[15px]">
              SocraticMind
            </span>
            <span className="hidden sm:inline text-slate-300">/</span>
            <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${getRoleColor(user.role)}`}>
              {getRoleLabel(user.role)}
            </span>
          </div>
        </div>

        {/* Workspace Display */}
        {workspaceName && (
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-indigo-50/50 border border-indigo-100 text-indigo-700 text-xs font-medium">
            <School className="h-3.5 w-3.5" />
            <span>School: {workspaceName}</span>
          </div>
        )}

        {/* User profile dropdown & Logout */}
        <div className="flex items-center gap-4">
          <div className="flex flex-col items-end text-right">
            <span className="text-xs font-semibold text-slate-700 truncate max-w-[160px] md:max-w-[200px]">
              {user.email}
            </span>
            {user.role === "IndividualStudent" && (
              <span className="text-[10px] text-amber-600 flex items-center gap-0.5 font-medium">
                <Sparkles className="h-2.5 w-2.5" /> Self-Guided Account
              </span>
            )}
          </div>

          <button
            onClick={logout}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 hover:text-red-700 text-slate-600 text-xs font-semibold transition-all duration-200"
            title="Log Out"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  );
};
