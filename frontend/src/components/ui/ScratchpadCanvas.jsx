import React, { useRef, useState, useEffect } from "react";
import { Edit2, Eraser, RotateCcw, Sparkles, Check, Copy, ArrowDownToLine, Loader2 } from "lucide-react";
import { api } from "../../services/api";
import { MarkdownRenderer } from "./MarkdownRenderer";

export const ScratchpadCanvas = ({ isOpen, onClose, onInsertAnswer }) => {
  const canvasRef = useRef(null);
  const currentPointsRef = useRef([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [mode, setMode] = useState("pen"); // 'pen' | 'eraser'
  const [color, setColor] = useState("#2563eb"); // default blue
  const [lineWidth, setLineWidth] = useState(3);
  const [hasDrawn, setHasDrawn] = useState(false);

  // AI Math Recognition State
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [recognizedMath, setRecognizedMath] = useState("");
  const [recognizeError, setRecognizeError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const rect = canvas.getBoundingClientRect();
    if (canvas.width !== rect.width || canvas.height !== rect.height) {
      const tempCanvas = document.createElement("canvas");
      tempCanvas.width = canvas.width;
      tempCanvas.height = canvas.height;
      const tempCtx = tempCanvas.getContext("2d");
      tempCtx.drawImage(canvas, 0, 0);

      canvas.width = rect.width || 600;
      canvas.height = 300;

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(tempCanvas, 0, 0);
    }
  }, [isOpen]);

  const getCoordinates = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  };

  const startDrawing = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const { x, y } = getCoordinates(e);

    currentPointsRef.current = [{ x, y }];

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = mode === "eraser" ? "#ffffff" : color;
    ctx.lineWidth = mode === "eraser" ? lineWidth * 4 : lineWidth;

    // Draw single dot in case of instant tap
    ctx.arc(x, y, (mode === "eraser" ? lineWidth * 2 : lineWidth) / 2, 0, Math.PI * 2);
    ctx.fillStyle = mode === "eraser" ? "#ffffff" : color;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, y);

    setIsDrawing(true);
    setHasDrawn(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const pt = getCoordinates(e);

    currentPointsRef.current.push(pt);
    const points = currentPointsRef.current;

    ctx.strokeStyle = mode === "eraser" ? "#ffffff" : color;
    ctx.lineWidth = mode === "eraser" ? lineWidth * 4 : lineWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Smooth Bézier curve interpolation through midpoints to eliminate mouse jitter
    if (points.length >= 3) {
      const p0 = points[points.length - 3];
      const p1 = points[points.length - 2];
      const p2 = points[points.length - 1];

      const mid1 = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
      const mid2 = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };

      ctx.beginPath();
      ctx.moveTo(mid1.x, mid1.y);
      ctx.quadraticCurveTo(p1.x, p1.y, mid2.x, mid2.y);
      ctx.stroke();
    } else if (points.length === 2) {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      ctx.lineTo(points[1].x, points[1].y);
      ctx.stroke();
    }
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const points = currentPointsRef.current;

    if (points.length > 2) {
      const last = points[points.length - 1];
      const prev = points[points.length - 2];
      ctx.beginPath();
      ctx.moveTo((prev.x + last.x) / 2, (prev.y + last.y) / 2);
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }

    ctx.closePath();
    currentPointsRef.current = [];
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
    setRecognizedMath("");
    setRecognizeError("");
  };

  const handleRecognizeMath = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasDrawn) return;

    setIsRecognizing(true);
    setRecognizeError("");
    try {
      const dataUrl = canvas.toDataURL("image/png");
      const res = await api.assignments.recognizeScratchpad(dataUrl);
      if (res.success && res.latex) {
        setRecognizedMath(res.latex);
      } else {
        setRecognizeError(res.text || "Could not recognize clear math symbols. Please write clearly and retry.");
      }
    } catch (err) {
      setRecognizeError(err.message || "Failed to recognize handwriting.");
    } finally {
      setIsRecognizing(false);
    }
  };

  const handleCopyMath = () => {
    if (!recognizedMath) return;
    navigator.clipboard.writeText(recognizedMath);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleInsert = () => {
    if (onInsertAnswer && recognizedMath) {
      onInsertAnswer(recognizedMath);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-md p-4 mb-4 transition-all">
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <Edit2 className="w-5 h-5 text-blue-600" />
          <h3 className="font-semibold text-slate-800 text-sm">Digital Scratchpad</h3>
          <span className="text-xs text-slate-400 font-normal hidden sm:inline">
            (Smooth Digital Ink + AI Math Recognizer)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={clearCanvas}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-lg border border-slate-200 transition-colors"
            title="Clear Scratchpad"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Clear
          </button>
          <button
            onClick={onClose}
            className="text-xs text-slate-400 hover:text-slate-600 px-2 py-1"
          >
            Close
          </button>
        </div>
      </div>

      {/* Toolbar Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3 bg-slate-50 p-2 rounded-lg border border-slate-200 text-xs">
        {/* Mode Selector */}
        <div className="flex items-center gap-1 bg-white p-1 rounded-md border border-slate-200">
          <button
            onClick={() => setMode("pen")}
            className={`flex items-center gap-1 px-2 py-1 rounded font-medium transition-colors ${
              mode === "pen"
                ? "bg-blue-50 text-blue-600 border border-blue-200"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Edit2 className="w-3.5 h-3.5" /> Pen
          </button>
          <button
            onClick={() => setMode("eraser")}
            className={`flex items-center gap-1 px-2 py-1 rounded font-medium transition-colors ${
              mode === "eraser"
                ? "bg-amber-50 text-amber-700 border border-amber-200"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Eraser className="w-3.5 h-3.5" /> Eraser
          </button>
        </div>

        {/* Colors */}
        {mode === "pen" && (
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">Color:</span>
            {["#1e293b", "#2563eb", "#dc2626", "#16a34a", "#9333ea"].map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                className={`w-5 h-5 rounded-full border-2 transition-transform ${
                  color === c ? "scale-125 border-slate-800 shadow-sm" : "border-white hover:scale-110"
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        )}

        {/* Thickness */}
        <div className="flex items-center gap-1.5">
          <span className="text-slate-500 font-medium">Size:</span>
          {[2, 4, 8].map((w) => (
            <button
              key={w}
              onClick={() => setLineWidth(w)}
              className={`px-2 py-0.5 rounded font-medium transition-colors ${
                lineWidth === w
                  ? "bg-slate-200 text-slate-800"
                  : "text-slate-500 hover:bg-slate-100"
              }`}
            >
              {w === 2 ? "Thin" : w === 4 ? "Medium" : "Thick"}
            </button>
          ))}
        </div>

        {/* AI Convert to Math Button */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRecognizeMath}
            disabled={isRecognizing || !hasDrawn}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-md font-semibold text-xs transition-all shadow-sm cursor-pointer"
            title="Convert handwritten doodle to typed math notation"
          >
            {isRecognizing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Converting...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Convert to Math (LaTeX)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Canvas Element */}
      <div className="relative border border-slate-300 rounded-lg overflow-hidden bg-white shadow-inner cursor-crosshair">
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="w-full touch-none block h-[220px] sm:h-[260px]"
        />
      </div>

      {/* AI Math Recognition Results Bar */}
      {recognizeError && (
        <div className="mt-3 p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
          {recognizeError}
        </div>
      )}

      {recognizedMath && (
        <div className="mt-3 p-3 bg-indigo-50/60 border border-indigo-200 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fade-in">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-indigo-700 uppercase tracking-wider">
              <Sparkles className="w-3 h-3 text-indigo-600" />
              <span>Recognized Formula Preview</span>
            </div>
            <div className="text-sm font-medium text-slate-800 bg-white px-3 py-1.5 rounded-lg border border-indigo-100 shadow-xs">
              <MarkdownRenderer content={`$${recognizedMath}$`} />
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center">
            <button
              type="button"
              onClick={handleCopyMath}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>

            {onInsertAnswer && (
              <button
                type="button"
                onClick={handleInsert}
                className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
              >
                <ArrowDownToLine className="w-3.5 h-3.5" />
                <span>Insert into Answer</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

