import React, { useState } from "react";
import { GraduationCap, LogOut, User, School, Sparkles, Menu, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";

export const TopNav = ({ onToggleMobileMenu, isMobileMenuOpen }) => {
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
        return "bg-red-50 border-red-200 text-red-700";
      case "Teacher":
        return "bg-blue-50 border-blue-200 text-blue-700";
      case "WorkspaceStudent":
        return "bg-indigo-50 border-indigo-200 text-indigo-700";
      case "IndividualStudent":
        return "bg-emerald-50 border-emerald-200 text-emerald-700";
      default:
        return "bg-slate-100 border-slate-200 text-slate-600";
    }
  };

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-sm text-slate-900">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {/* Mobile Collapsible Drawer Trigger */}
          {onToggleMobileMenu && (
            <button
              onClick={onToggleMobileMenu}
              className="md:hidden p-1.5 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors shrink-0 cursor-pointer"
              title="Toggle Menu"
            >
              {isMobileMenuOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>
          )}

          <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-blue-600 flex items-center justify-center shadow-sm shrink-0">
            <GraduationCap className="h-4.5 w-4.5 sm:h-5 sm:w-5 text-white" strokeWidth={2.2} />
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <span
              className="font-bold tracking-tight text-base sm:text-lg text-slate-900 shrink-0"
              style={{ fontFamily: "'Fraunces', serif" }}
            >
              SocraticMind<em className="not-italic text-blue-600">.</em>
            </span>
            <span className="hidden sm:inline text-slate-300">/</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-semibold border truncate max-w-[90px] sm:max-w-none ${getRoleColor(user.role)}`}>
              {getRoleLabel(user.role)}
            </span>
          </div>
        </div>

        {/* Workspace Display */}
        {workspaceName && (
          <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs font-medium">
            <School className="h-3.5 w-3.5 text-blue-500" />
            <span>School: {workspaceName}</span>
          </div>
        )}

        {/* User profile dropdown & Logout */}
        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          <div className="flex flex-col items-end text-right">
            <span className="text-xs font-semibold text-slate-800 truncate max-w-[100px] xs:max-w-[140px] sm:max-w-[200px]">
              {user.email}
            </span>
            {user.role === "IndividualStudent" && (
              <span className="hidden sm:flex text-[10px] text-emerald-600 items-center gap-0.5 font-medium">
                <Sparkles className="h-2.5 w-2.5 text-blue-500" /> Self-Guided Vault
              </span>
            )}
          </div>

          <button
            onClick={logout}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-white border border-slate-200 hover:border-red-300 hover:text-red-600 hover:bg-red-50 text-slate-600 text-xs font-semibold transition-all duration-200 cursor-pointer shrink-0"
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

