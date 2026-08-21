import React from "react";

export const Card = ({ className = "", children }) => (
  <div
    className={`bg-white rounded-2xl border border-slate-200 text-slate-900 shadow-sm ${className}`}
  >
    {children}
  </div>
);

