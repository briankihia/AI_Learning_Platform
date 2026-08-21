import React, { useState } from "react";
import { Calculator, Sparkles } from "lucide-react";
import { MarkdownRenderer } from "./MarkdownRenderer";

const MATH_SYMBOLS = [
  { label: "√x", symbol: "\\sqrt{x}", title: "Square root" },
  { label: "x²", symbol: "^2", title: "Squared" },
  { label: "xⁿ", symbol: "^{n}", title: "Exponent" },
  { label: "a/b", symbol: "\\frac{a}{b}", title: "Fraction" },
  { label: "π", symbol: "\\pi", title: "Pi" },
  { label: "θ", symbol: "\\theta", title: "Theta" },
  { label: "∞", symbol: "\\infty", title: "Infinity" },
  { label: "∫", symbol: "\\int", title: "Integral" },
  { label: "∑", symbol: "\\sum", title: "Summation" },
  { label: "±", symbol: "\\pm", title: "Plus-minus" },
  { label: "≠", symbol: "\\neq", title: "Not equal" },
  { label: "≤", symbol: "\\leq", title: "Less than or equal" },
  { label: "≥", symbol: "\\geq", title: "Greater than or equal" },
  { label: "≈", symbol: "\\approx", title: "Approximately" },
];

export const MathToolbar = ({ onInsertSymbol, currentInput = "" }) => {
  const [showSymbols, setShowSymbols] = useState(false);

  return (
    <div className="mt-2 text-xs">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <button
          type="button"
          onClick={() => setShowSymbols(!showSymbols)}
          className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 font-medium py-1 px-2 rounded bg-blue-50 hover:bg-blue-100 transition-colors"
        >
          <Calculator className="w-3.5 h-3.5" />
          {showSymbols ? "Hide Math Symbols" : "Insert Math Symbols / LaTeX"}
        </button>

        {currentInput && currentInput.includes("\\") && (
          <div className="flex items-center gap-1 text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
            <Sparkles className="w-3 h-3 text-amber-500" />
            <span>Math Preview Active</span>
          </div>
        )}
      </div>

      {showSymbols && (
        <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg shadow-sm mb-2">
          <div className="flex flex-wrap gap-1.5">
            {MATH_SYMBOLS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => onInsertSymbol(item.symbol)}
                title={item.title}
                className="px-2.5 py-1 bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 font-mono text-slate-700 hover:text-blue-700 rounded text-xs transition-colors shadow-xs"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Live Math Expression Preview */}
      {currentInput && (currentInput.includes("\\") || currentInput.includes("^")) && (
        <div className="p-2 bg-blue-50/70 border border-blue-100 rounded-md">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-600 block mb-0.5">
            Formatted Expression Preview
          </span>
          <div className="text-slate-800 text-xs">
            <MarkdownRenderer content={`$${currentInput}$`} />
          </div>
        </div>
      )}
    </div>
  );
};
