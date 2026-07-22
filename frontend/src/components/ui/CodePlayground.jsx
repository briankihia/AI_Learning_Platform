import React, { useState, useEffect, useRef } from "react";
import { Play, Copy, Check, ChevronRight, RefreshCw, X, FileCode, Terminal } from "lucide-react";

const starterCode = {
  javascript: `// Write your JavaScript code here
function solve() {
    const numbers = [1, 2, 3, 4, 5];
    const squared = numbers.map(x => x * x);
    console.log("Squared numbers:", squared);
    return "Result is: " + squared.join(", ");
}

solve();`,
  python: `# Write your Python code here
def solve():
    numbers = [1, 2, 3, 4, 5]
    squared = [x**2 for x in numbers]
    print("Squared numbers:", squared)
    return f"Result is: {squared}"

solve()`
};

export function CodePlayground({ onClose, onInsertAnswer }) {
  const [lang, setLang] = useState("javascript");
  const [code, setCode] = useState(starterCode.javascript);
  const [output, setOutput] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [isSuccess, setIsSuccess] = useState(true);
  const [pyodideState, setPyodideState] = useState("idle"); // idle | loading | ready | error
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedOutput, setCopiedOutput] = useState(false);

  const textareaRef = useRef(null);
  const lineCount = code.split("\n").length;

  useEffect(() => {
    // Update code to default starter when language changes
    setCode(starterCode[lang]);
    setOutput("");
  }, [lang]);

  // Load Pyodide dynamically from CDN on-demand
  const initPyodide = async () => {
    if (window.pyodideInstance) {
      setPyodideState("ready");
      return window.pyodideInstance;
    }

    setPyodideState("loading");
    try {
      // 1. Create script element if not exists
      if (!window.loadPyodide) {
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://cdn.jsdelivr.net/pyodide/v0.26.1/full/pyodide.js";
          script.onload = () => resolve();
          script.onerror = (err) => reject(err);
          document.head.appendChild(script);
        });
      }

      // 2. Initialize pyodide kernel
      const pyodide = await window.loadPyodide({
        indexURL: "https://cdn.jsdelivr.net/pyodide/v0.26.1/full/"
      });

      window.pyodideInstance = pyodide;
      setPyodideState("ready");
      return pyodide;
    } catch (err) {
      console.error("Pyodide loading failed:", err);
      setPyodideState("error");
      throw new Error("Failed to load Python environment.");
    }
  };

  const handleRunJS = () => {
    setIsRunning(true);
    const logs = [];
    const originalLog = console.log;
    
    // Intercept console.log
    console.log = (...args) => {
      logs.push(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' '));
    };

    try {
      // Execute the user code in a function context
      const runFn = new Function(code);
      const returnValue = runFn();
      
      console.log = originalLog;
      setIsSuccess(true);
      
      let resText = logs.join("\n");
      if (returnValue !== undefined) {
        resText += (resText ? "\n" : "") + `-> Return: ${typeof returnValue === 'object' ? JSON.stringify(returnValue) : String(returnValue)}`;
      }
      setOutput(resText || "Code executed successfully with no print outputs.");
    } catch (err) {
      console.log = originalLog;
      setIsSuccess(false);
      setOutput(`Error: ${err.message}\n${err.stack ? err.stack.split('\n').slice(0, 3).join('\n') : ''}`);
    } finally {
      setIsRunning(false);
    }
  };

  const handleRunPython = async () => {
    setIsRunning(true);
    setOutput("Executing Python code...");
    
    try {
      const pyodide = await initPyodide();
      const logs = [];

      // Set standard out and err streams
      pyodide.setStdout({ batched: (str) => logs.push(str) });
      pyodide.setStderr({ batched: (str) => logs.push(str) });

      // Run code async
      const pyResult = await pyodide.runPythonAsync(code);
      setIsSuccess(true);

      let resText = logs.join("\n");
      if (pyResult !== undefined && pyResult !== null) {
        // Convert Pyodide proxy objects to JS if needed
        const jsVal = typeof pyResult.toJS === "function" ? pyResult.toJS() : pyResult;
        resText += (resText ? "\n" : "") + `-> Return: ${typeof jsVal === 'object' ? JSON.stringify(jsVal) : String(jsVal)}`;
      }
      setOutput(resText || "Code executed successfully with no print outputs.");
    } catch (err) {
      setIsSuccess(false);
      setOutput(err.message || String(err));
    } finally {
      setIsRunning(false);
    }
  };

  const handleRun = () => {
    if (lang === "javascript") {
      handleRunJS();
    } else {
      handleRunPython();
    }
  };

  const copyCode = () => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1500);
  };

  const copyOutput = () => {
    navigator.clipboard.writeText(output);
    setCopiedOutput(true);
    setTimeout(() => setCopiedOutput(false), 1500);
  };

  // Indentation support for Tab key in textarea
  const handleKeyDown = (e) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const start = e.target.selectionStart;
      const end = e.target.selectionEnd;
      const val = e.target.value;
      const newCode = val.substring(0, start) + "    " + val.substring(end);
      setCode(newCode);
      // Put cursor back after tab insertion
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start + 4;
        }
      }, 0);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden text-slate-200">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-slate-950 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-indigo-400" />
          <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Interactive Code Sandbox
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onClose}
            className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-100 transition-all"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Tabs and Controls */}
      <div className="flex items-center justify-between px-4 py-2 bg-slate-900/60 border-b border-slate-800 text-xs">
        <div className="flex gap-1.5">
          <button
            onClick={() => setLang("javascript")}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
              lang === "javascript"
                ? "bg-slate-800 text-indigo-400 shadow-sm border border-slate-700/60"
                : "text-slate-400 hover:bg-slate-800/40 hover:text-slate-200"
            }`}
          >
            JavaScript
          </button>
          <button
            onClick={() => setLang("python")}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all flex items-center gap-1.5 ${
              lang === "python"
                ? "bg-slate-800 text-indigo-400 shadow-sm border border-slate-700/60"
                : "text-slate-400 hover:bg-slate-800/40 hover:text-slate-200"
            }`}
          >
            Python
            {pyodideState === "loading" && (
              <RefreshCw className="h-3 w-3 animate-spin text-amber-500" />
            )}
            {pyodideState === "ready" && (
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={copyCode}
            className="flex items-center gap-1 text-slate-400 hover:text-slate-200 hover:bg-slate-800 px-2.5 py-1.5 rounded-lg transition-all"
            title="Copy Code to Clipboard"
          >
            {copiedCode ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>Copy</span>
          </button>

          <button
            onClick={handleRun}
            disabled={isRunning || (lang === "python" && pyodideState === "loading")}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition-all disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>{isRunning ? "Running..." : "Run"}</span>
          </button>
        </div>
      </div>

      {/* Editor Body */}
      <div className="flex-1 flex flex-row overflow-hidden min-h-[220px]">
        {/* Line Numbers */}
        <div className="bg-slate-950 py-4 px-2 text-right select-none font-mono text-xs text-slate-600 border-r border-slate-800/50 min-w-[32px]">
          {Array.from({ length: lineCount }).map((_, idx) => (
            <div key={idx} className="h-[20px] leading-[20px]">
              {idx + 1}
            </div>
          ))}
        </div>

        {/* Text Area */}
        <textarea
          ref={textareaRef}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={handleKeyDown}
          className="flex-1 bg-slate-950 text-slate-100 font-mono text-xs p-4 focus:outline-none resize-none leading-[20px] overflow-y-auto"
          spellCheck={false}
          placeholder="// Write and test your code here..."
        />
      </div>

      {/* Output Console */}
      <div className="h-[180px] border-t border-slate-800 flex flex-col bg-slate-950">
        <div className="flex items-center justify-between px-4 py-2 bg-slate-900 border-b border-slate-800 text-[10px] text-slate-400 select-none">
          <div className="flex items-center gap-1">
            <Terminal className="h-3 w-3" />
            <span className="font-bold uppercase tracking-wider">Console Output</span>
          </div>

          <div className="flex gap-2">
            {output && (
              <button
                onClick={copyOutput}
                className="hover:text-slate-200 transition-colors"
                title="Copy Console Output"
              >
                {copiedOutput ? "Copied!" : "Copy Output"}
              </button>
            )}

            {output && onInsertAnswer && (
              <button
                onClick={() => onInsertAnswer(output)}
                className="text-indigo-400 hover:text-indigo-300 font-semibold transition-colors"
              >
                Insert Output as Answer
              </button>
            )}
            
            {onInsertAnswer && (
              <button
                onClick={() => onInsertAnswer(code)}
                className="text-emerald-400 hover:text-emerald-300 font-semibold transition-colors"
              >
                Insert Code as Answer
              </button>
            )}
          </div>
        </div>

        <div className="flex-grow p-4 overflow-y-auto font-mono text-[11px] leading-relaxed scrollbar-thin">
          {isRunning ? (
            <div className="flex items-center gap-2 text-slate-400">
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              <span>
                {lang === "python" && pyodideState === "loading"
                  ? "Loading Pyodide WASM environment (takes a few seconds on first run)..."
                  : "Executing script..."}
              </span>
            </div>
          ) : output ? (
            <pre
              className={`whitespace-pre-wrap ${
                isSuccess ? "text-slate-200" : "text-rose-400 font-semibold"
              }`}
            >
              {output}
            </pre>
          ) : (
            <span className="text-slate-500 italic">No output. Click "Run" to execute code.</span>
          )}
        </div>
      </div>
      
      {/* Footer warning */}
      <div className="px-4 py-1.5 bg-slate-950 border-t border-slate-900/60 text-[9px] text-slate-500 flex justify-between select-none">
        <span>Execution runs client-side in your browser.</span>
        <span className="text-amber-500/80 font-medium">Caution: Avoid infinite loops.</span>
      </div>
    </div>
  );
}
