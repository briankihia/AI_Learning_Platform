import React from "react";

export const SubTabs = ({ tabs, active, onChange }) => {
  return (
    <div className="border-b border-slate-200 mb-6">
      <div className="flex items-center gap-6 overflow-x-auto no-scrollbar">
        {tabs.map((t) => {
          const Icon = t.icon;
          const isActive = t.key === active;
          return (
            <button
              key={t.key}
              onClick={() => onChange(t.key)}
              className={`relative flex items-center gap-1.5 pb-3 pt-1 text-sm font-medium whitespace-nowrap transition-colors duration-200 cursor-pointer ${
                isActive
                  ? "text-blue-600"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {Icon && <Icon className="h-3.5 w-3.5" />}
              {t.label}
              <span
                className={`absolute left-0 right-0 -bottom-px h-[2px] rounded-full transition-all duration-200 ${
                  isActive ? "bg-blue-600" : "bg-transparent"
                }`}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};

