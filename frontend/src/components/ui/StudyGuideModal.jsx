import React, { useState } from "react";
import {
  BookOpen,
  X,
  Printer,
  Download,
  Copy,
  Check,
  Sparkles,
  AlertTriangle,
  Lightbulb,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Award,
  RefreshCw
} from "lucide-react";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { Pill } from "./Pill";
import { SecondaryButton, PrimaryButton } from "./Button";

export function StudyGuideModal({ guide, onClose, onRegenerate, onLaunchBooster, isRegenerating = false }) {
  const [activeTab, setActiveTab] = useState("mistakes"); // 'mistakes' | 'formulas' | 'self_check'
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const [revealedSolutions, setRevealedSolutions] = useState({});

  if (!guide) return null;

  const toggleSolution = (idx) => {
    setRevealedSolutions((prev) => ({
      ...prev,
      [idx]: !prev[idx],
    }));
  };

  // Generate clean Markdown text for copying or downloading
  const buildMarkdownContent = () => {
    let md = `# ${guide.title || "Personalized Study Guide & Mistake Journal"}\n\n`;
    md += `**Executive Summary:** ${guide.summary || "No summary provided."}\n\n`;
    md += `**Mastery Status:** ${guide.mastery_score_text || "Reviewed"}\n`;
    md += `**Total Reviewed Questions:** ${guide.total_reviewed_questions || 0}\n\n`;
    md += `---\n\n## 📖 Mistake Journal & Takeaway Rules\n\n`;

    if (guide.mistakes && guide.mistakes.length > 0) {
      guide.mistakes.forEach((m, i) => {
        md += `### ${i + 1}. ${m.question_text}\n`;
        md += `- **Initial Attempt / Misunderstanding:** ${m.student_initial_attempt}\n`;
        md += `- **Why It Failed:** ${m.underlying_misunderstanding}\n`;
        md += `- **💡 Key Takeaway Rule:** ${m.takeaway_rule}\n\n`;
      });
    } else {
      md += `*No significant mistakes detected in this session.*\n\n`;
    }

    md += `---\n\n## 📐 Formula & Theorem Vault\n\n`;
    if (guide.formula_vault && guide.formula_vault.length > 0) {
      guide.formula_vault.forEach((f) => {
        md += `### ${f.name}\n`;
        md += `$$${f.latex_formula}$$\n`;
        md += `*When to use:* ${f.when_to_use}\n\n`;
      });
    } else {
      md += `*No formula references needed for this session.*\n\n`;
    }

    md += `---\n\n## 🎯 Self-Check Practice Questions\n\n`;
    if (guide.self_check_questions && guide.self_check_questions.length > 0) {
      guide.self_check_questions.forEach((q, i) => {
        md += `**Question ${i + 1}:** ${q.question}\n\n`;
        md += `*Correct Answer:* **${q.answer}**\n\n`;
        md += `*Explanation:* ${q.explanation}\n\n`;
      });
    }

    return md;
  };

  const handleCopyMarkdown = () => {
    const md = buildMarkdownContent();
    navigator.clipboard.writeText(md);
    setCopiedMarkdown(true);
    setTimeout(() => setCopiedMarkdown(false), 2000);
  };

  const handleDownloadMarkdown = () => {
    const md = buildMarkdownContent();
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeTitle = (guide.title || "Study_Guide").replace(/[^a-z0-9]/gi, "_").toLowerCase();
    a.href = url;
    a.download = `${safeTitle}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Isolated Single-Document Print/PDF Handler
  const handleIsolatedPrint = () => {
    // 1. Build printable HTML document
    const title = guide.title || "Personalized Study Guide";
    const summary = guide.summary || "";
    const mastery = guide.mastery_score_text || "Reviewed";

    let mistakesHtml = "";
    if (guide.mistakes && guide.mistakes.length > 0) {
      mistakesHtml = guide.mistakes.map((m, idx) => `
        <div style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; margin-bottom: 14px; background: #ffffff; page-break-inside: avoid;">
          <div style="font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; margin-bottom: 4px;">Problem #${idx + 1}</div>
          <div style="font-size: 14px; font-weight: 600; color: #0f172a; margin-bottom: 10px;">${escapeHtml(m.question_text)}</div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; font-size: 12px;">
            <div style="background: #fff1f2; border: 1px solid #ffe4e6; padding: 10px; border-radius: 6px;">
              <strong style="color: #e11d48; display: block; font-size: 10px; text-transform: uppercase; margin-bottom: 4px;">Initial Attempt / Error</strong>
              <div style="font-family: monospace; color: #1e293b; margin-bottom: 4px;">${escapeHtml(m.student_initial_attempt)}</div>
              <div style="color: #475569; font-size: 11px;">${escapeHtml(m.underlying_misunderstanding)}</div>
            </div>
            <div style="background: #ecfdf5; border: 1px solid #d1fae5; padding: 10px; border-radius: 6px;">
              <strong style="color: #059669; display: block; font-size: 10px; text-transform: uppercase; margin-bottom: 4px;">💡 Key Takeaway Rule</strong>
              <div style="color: #064e3b; font-weight: 500;">${escapeHtml(m.takeaway_rule)}</div>
            </div>
          </div>
        </div>
      `).join("");
    } else {
      mistakesHtml = "<p style='color: #64748b; font-style: italic;'>No mistakes recorded in this session. Great job!</p>";
    }

    let formulasHtml = "";
    if (guide.formula_vault && guide.formula_vault.length > 0) {
      formulasHtml = `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; page-break-inside: avoid;">
          ${guide.formula_vault.map((f) => `
            <div style="border: 1px solid #e0e7ff; background: #f8faff; border-radius: 8px; padding: 12px;">
              <div style="font-weight: 700; font-size: 13px; color: #3730a3; margin-bottom: 6px;">${escapeHtml(f.name)}</div>
              <div style="background: #ffffff; border: 1px solid #e2e8f0; padding: 8px; border-radius: 6px; text-align: center; font-family: monospace; font-size: 13px; margin-bottom: 6px;">
                ${escapeHtml(f.latex_formula)}
              </div>
              <div style="font-size: 11px; color: #475569;"><strong>When to use:</strong> ${escapeHtml(f.when_to_use)}</div>
            </div>
          `).join("")}
        </div>
      `;
    } else {
      formulasHtml = "<p style='color: #64748b; font-style: italic;'>No formula references generated.</p>";
    }

    let questionsHtml = "";
    if (guide.self_check_questions && guide.self_check_questions.length > 0) {
      questionsHtml = guide.self_check_questions.map((q, idx) => `
        <div style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; margin-bottom: 12px; background: #ffffff; page-break-inside: avoid;">
          <div style="font-size: 11px; font-weight: 700; color: #059669; text-transform: uppercase; margin-bottom: 4px;">Practice Question #${idx + 1}</div>
          <div style="font-size: 13px; font-weight: 600; color: #0f172a; margin-bottom: 8px;">${escapeHtml(q.question)}</div>
          <div style="background: #f0fdf4; border: 1px solid #bbf7d0; padding: 8px 12px; border-radius: 6px; font-size: 12px;">
            <strong style="color: #166534;">Correct Answer:</strong> <span style="color: #14532d;">${escapeHtml(q.answer)}</span>
            <div style="color: #374151; margin-top: 4px; font-size: 11px;"><strong>Explanation:</strong> ${escapeHtml(q.explanation)}</div>
          </div>
        </div>
      `).join("");
    } else {
      questionsHtml = "<p style='color: #64748b; font-style: italic;'>No self-check questions provided.</p>";
    }

    const printDocHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>${escapeHtml(title)}</title>
          <style>
            @page {
              margin: 15mm;
              size: letter;
            }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
              color: #0f172a;
              line-height: 1.5;
              padding: 0;
              margin: 0;
              background: #ffffff;
            }
            .header-banner {
              border-bottom: 2px solid #4f46e5;
              padding-bottom: 12px;
              margin-bottom: 16px;
            }
            .title {
              font-size: 20px;
              font-weight: 800;
              color: #1e1b4b;
              margin: 0 0 4px 0;
            }
            .meta {
              font-size: 11px;
              color: #64748b;
              display: flex;
              gap: 16px;
            }
            .summary-box {
              background: #eef2ff;
              border: 1px solid #c7d2fe;
              border-radius: 8px;
              padding: 12px;
              font-size: 12px;
              color: #312e81;
              margin-bottom: 20px;
            }
            .section-title {
              font-size: 14px;
              font-weight: 700;
              color: #0f172a;
              text-transform: uppercase;
              letter-spacing: 0.5px;
              border-bottom: 1px solid #cbd5e1;
              padding-bottom: 4px;
              margin: 20px 0 12px 0;
            }
            .footer {
              margin-top: 30px;
              padding-top: 10px;
              border-top: 1px solid #e2e8f0;
              font-size: 10px;
              color: #94a3b8;
              text-align: center;
            }
          </style>
        </head>
        <body>
          <div class="header-banner">
            <h1 class="title">${escapeHtml(title)}</h1>
            <div class="meta">
              <span><strong>Status:</strong> ${escapeHtml(mastery)}</span>
              <span><strong>Reviewed Questions:</strong> ${guide.total_reviewed_questions || 0}</span>
              <span><strong>Generated:</strong> ${new Date().toLocaleDateString()}</span>
            </div>
          </div>

          <div class="summary-box">
            <strong>Executive Synthesis:</strong> ${escapeHtml(summary)}
          </div>

          <div class="section-title">📖 Mistake Journal & Takeaway Rules</div>
          ${mistakesHtml}

          <div class="section-title">📐 Formula & Theorem Vault</div>
          ${formulasHtml}

          <div class="section-title">🎯 Check-For-Understanding Self-Check</div>
          ${questionsHtml}

          <div class="footer">
            Generated by Socratic AI Learning Platform • Individual Student Study Guide
          </div>
        </body>
      </html>
    `;

    // 2. Create invisible iframe and trigger print on it
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(printDocHtml);
    doc.close();

    iframe.contentWindow.focus();
    setTimeout(() => {
      iframe.contentWindow.print();
      setTimeout(() => {
        document.body.removeChild(iframe);
      }, 1000);
    }, 250);
  };

  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 z-50 animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
        
        {/* Header Bar */}
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-linear-to-r from-indigo-50/60 via-white to-blue-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-slate-900 text-base sm:text-lg">
                  {guide.title || "Personalized Study Guide"}
                </h2>
                {guide.mastery_score_text && (
                  <Pill tone="green">
                    <Award className="h-3 w-3 mr-1" /> {guide.mastery_score_text}
                  </Pill>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                AI synthesis based on your practice submissions and Socratic dialogues
              </p>
            </div>
          </div>

          {/* Action Tools */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {onRegenerate && (
              <SecondaryButton
                onClick={() => onRegenerate(guide.assignment_id)}
                disabled={isRegenerating}
                className="text-xs px-2.5 py-1.5 text-indigo-700 hover:bg-indigo-50"
                title="Re-analyze your latest problem attempts"
              >
                <RefreshCw className={`h-3.5 w-3.5 mr-1 ${isRegenerating ? "animate-spin" : ""}`} />
                {isRegenerating ? "Updating..." : "Update Guide"}
              </SecondaryButton>
            )}
            
            <SecondaryButton onClick={handleCopyMarkdown} className="text-xs px-2.5 py-1.5">
              {copiedMarkdown ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 mr-1" />
                  <span className="text-emerald-700 font-semibold">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 mr-1" /> Copy MD
                </>
              )}
            </SecondaryButton>

            <SecondaryButton onClick={handleDownloadMarkdown} className="text-xs px-2.5 py-1.5" title="Download Markdown file">
              <Download className="h-3.5 w-3.5 mr-1" /> Download .md
            </SecondaryButton>

            <PrimaryButton onClick={handleIsolatedPrint} className="text-xs px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white" title="Print or Save as PDF">
              <Printer className="h-3.5 w-3.5 mr-1" /> Print / Save PDF
            </PrimaryButton>

            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer ml-1"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Executive Summary Card */}
        <div className="px-5 py-3.5 bg-indigo-50/40 border-b border-indigo-100 text-xs text-indigo-950 flex items-start gap-2.5 shrink-0">
          <Sparkles className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed font-medium">{guide.summary}</p>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 pt-3 border-b border-slate-100 flex items-center gap-2 bg-slate-50/50 shrink-0 overflow-x-auto">
          <button
            onClick={() => setActiveTab("mistakes")}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "mistakes"
                ? "border-indigo-600 text-indigo-700 bg-white rounded-t-lg shadow-2xs"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
            <span>Mistake Journal ({guide.mistakes ? guide.mistakes.length : 0})</span>
          </button>

          <button
            onClick={() => setActiveTab("formulas")}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "formulas"
                ? "border-indigo-600 text-indigo-700 bg-white rounded-t-lg shadow-2xs"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 text-indigo-500" />
            <span>Formula Vault ({guide.formula_vault ? guide.formula_vault.length : 0})</span>
          </button>

          <button
            onClick={() => setActiveTab("self_check")}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "self_check"
                ? "border-indigo-600 text-indigo-700 bg-white rounded-t-lg shadow-2xs"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            <span>Self-Check Practice ({guide.self_check_questions ? guide.self_check_questions.length : 0})</span>
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          
          {/* Section 1: Mistake Journal */}
          {activeTab === "mistakes" && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 pb-1 border-b border-slate-100">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Mistake Journal & Socratic Takeaways
                </h3>
              </div>

              {!guide.mistakes || guide.mistakes.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-slate-200">
                  <CheckCircle2 className="h-6 w-6 text-emerald-500 mx-auto mb-1.5" />
                  No significant errors detected in this practice session! Excellent accuracy.
                </div>
              ) : (
                <div className="space-y-4">
                  {guide.mistakes.map((m, idx) => (
                    <div
                      key={idx}
                      className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            Problem Context #{idx + 1}
                          </span>
                          <p className="text-xs font-semibold text-slate-900">
                            {m.question_text}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="p-3 bg-red-50/50 rounded-lg border border-red-100 space-y-1">
                          <span className="text-[10px] font-bold text-red-600 uppercase tracking-wider block">
                            Initial Attempt / Confusion
                          </span>
                          <p className="text-slate-800 font-mono text-xs">{m.student_initial_attempt}</p>
                          <p className="text-slate-600 text-[11px] leading-relaxed pt-1">{m.underlying_misunderstanding}</p>
                        </div>

                        <div className="p-3 bg-emerald-50/60 rounded-lg border border-emerald-100 space-y-1">
                          <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider flex items-center gap-1">
                            <Lightbulb className="h-3 w-3 text-emerald-600" /> Key Takeaway Rule
                          </span>
                          <p className="text-emerald-950 font-medium text-xs leading-relaxed">
                            {m.takeaway_rule}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Section 2: Formula & Theorem Vault */}
          {activeTab === "formulas" && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 pb-1 border-b border-slate-100">
                <BookOpen className="h-4 w-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Formula & Theorem Vault
                </h3>
              </div>

              {!guide.formula_vault || guide.formula_vault.length === 0 ? (
                <p className="text-center py-6 text-xs text-slate-400">No formula references generated.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {guide.formula_vault.map((f, idx) => (
                    <div
                      key={idx}
                      className="bg-indigo-50/30 border border-indigo-100 rounded-xl p-4 space-y-2.5 shadow-2xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-indigo-900 text-xs">{f.name}</span>
                        <Pill tone="indigo">Formula</Pill>
                      </div>

                      {/* Formula LaTeX Display */}
                      <div className="p-3 bg-white rounded-lg border border-indigo-100 text-center text-sm font-mono text-slate-900 overflow-x-auto">
                        <MarkdownRenderer content={`$$${f.latex_formula}$$`} />
                      </div>

                      <div className="text-xs text-slate-600">
                        <strong className="text-slate-700">When to use:</strong> {f.when_to_use}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Section 3: Interactive Self-Check Practice */}
          {activeTab === "self_check" && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 pb-1 border-b border-slate-100">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Check-For-Understanding Self-Check
                </h3>
              </div>

              {onLaunchBooster && guide.booster_assignment_id && (
                <div className="bg-linear-to-r from-amber-500 via-indigo-600 to-indigo-700 text-white rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                  <div className="space-y-0.5">
                    <span className="font-bold text-xs flex items-center gap-1.5 text-white">
                      <Sparkles className="h-4 w-4 text-amber-300" /> Dedicated Interactive Booster Session
                    </span>
                    <p className="text-[11px] text-indigo-100">
                      Practice these {guide.self_check_questions?.length || 2} questions in live sandbox mode with AI Socratic tutoring and digital scratchpad.
                    </p>
                  </div>
                  <PrimaryButton
                    onClick={() => {
                      onClose();
                      onLaunchBooster(guide.booster_assignment_id);
                    }}
                    className="bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs shrink-0 shadow-sm"
                  >
                    🚀 Start Booster Practice
                  </PrimaryButton>
                </div>
              )}

              {!guide.self_check_questions || guide.self_check_questions.length === 0 ? (
                <p className="text-center py-6 text-xs text-slate-400">No self-check questions provided.</p>
              ) : (
                <div className="space-y-4">
                  {guide.self_check_questions.map((q, idx) => (
                    <div
                      key={idx}
                      className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">
                            Practice Question #{idx + 1}
                          </span>
                          <p className="text-xs font-semibold text-slate-900">{q.question}</p>
                        </div>

                        <SecondaryButton
                          onClick={() => toggleSolution(idx)}
                          className="text-[11px] px-2.5 py-1 shrink-0"
                        >
                          {revealedSolutions[idx] ? (
                            <>
                              <ChevronUp className="h-3.5 w-3.5 mr-1" /> Hide Solution
                            </>
                          ) : (
                            <>
                              <ChevronDown className="h-3.5 w-3.5 mr-1" /> Reveal Solution
                            </>
                          )}
                        </SecondaryButton>
                      </div>

                      {/* Solution Dropdown */}
                      {revealedSolutions[idx] && (
                        <div className="p-3.5 bg-emerald-50/50 rounded-xl border border-emerald-100 text-xs space-y-2 animate-fade-in">
                          <div className="flex items-center gap-2 font-bold text-emerald-800">
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                            <span>Correct Answer: {q.answer}</span>
                          </div>
                          <div className="text-slate-700 leading-relaxed text-[11px]">
                            <strong>Explanation:</strong> {q.explanation}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400 shrink-0">
          <span>Reviewed {guide.total_reviewed_questions || 0} practice questions</span>
          <SecondaryButton onClick={onClose} className="text-xs px-3 py-1">
            Close Study Guide
          </SecondaryButton>
        </div>

      </div>
    </div>
  );
}
