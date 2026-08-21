import React from "react";

export const PrimaryButton = ({ children, className = "", ...props }) => (
  <button
    {...props}
    className={`inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 text-white text-sm font-semibold px-4 py-2.5 shadow-sm hover:bg-blue-700 active:scale-[0.98] transition-all duration-200 disabled:opacity-40 disabled:pointer-events-none cursor-pointer ${className}`}
  >
    {children}
  </button>
);

export const SecondaryButton = ({ children, className = "", ...props }) => (
  <button
    {...props}
    className={`inline-flex items-center justify-center gap-2 rounded-xl bg-white text-slate-700 text-sm font-medium px-4 py-2.5 border border-slate-200 hover:bg-slate-50 hover:border-slate-300 active:scale-[0.98] transition-all duration-200 cursor-pointer disabled:opacity-40 disabled:pointer-events-none ${className}`}
  >
    {children}
  </button>
);

