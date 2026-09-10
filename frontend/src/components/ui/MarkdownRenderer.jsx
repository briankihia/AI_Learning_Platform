import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import katex from "katex";

// Helper to safely render LaTeX string with KaTeX
function renderLatexHtml(formula, displayMode = false) {
  if (!formula || !formula.trim()) return "";
  try {
    return katex.renderToString(formula.trim(), {
      displayMode,
      throwOnError: false,
      trust: false,
      strict: false,
    });
  } catch (err) {
    console.warn("KaTeX render error:", err);
    return formula;
  }
}

// Convert plain exponents like x^2, 2^2, (x+1)^3 if not in LaTeX
function formatSimpleMathExponents(text) {
  if (!text) return "";
  // If text already has latex markers, don't double replace
  if (text.includes("\\(") || text.includes("\\[") || text.includes("$")) {
    return text;
  }
  // Replace standalone patterns like x^2, 3x^2, (x-2)^2, 2^2 with LaTeX \( ... \)
  const formatted = text.replace(/(?:\b|\()([a-zA-Z0-9_\(\)\+\-\*\/]+)\^([a-zA-Z0-9\+\-]+)(?:\b|\))/g, (match) => {
    return `\\( ${match} \\)`;
  });
  return formatted;
}

// Simple syntax highlighter for code blocks
function highlightCode(code, language) {
  if (!code) return "";
  let escaped = code
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  escaped = escaped.replace(/(\/\/.*|#.*)/g, '<span class="text-slate-400 font-normal">$1</span>');
  escaped = escaped.replace(/(&quot;[\s\S]*?&quot;)/g, '<span class="text-emerald-400">$1</span>');
  escaped = escaped.replace(/('[\s\S]*?')/g, '<span class="text-emerald-400">$1</span>');

  const keywords = [
    "def", "class", "return", "import", "from", "if", "else", "elif", "for", "while", "in", 
    "try", "except", "const", "let", "var", "function", "await", "async", "print", "console", "log",
    "true", "false", "None", "True", "False", "null", "undefined", "break", "continue"
  ];
  
  keywords.forEach((word) => {
    const regex = new RegExp(`\\b(${word})\\b`, "g");
    escaped = escaped.replace(regex, (match, p1) => {
      return `<span class="text-indigo-400 font-semibold">${p1}</span>`;
    });
  });

  escaped = escaped.replace(/\b(\d+)\b/g, '<span class="text-amber-400">$1</span>');
  return escaped;
}

// Process a text block with inline markdown (bold, italic, math, inline code)
function renderFormattedInlineText(text, keyPrefix = "inline") {
  if (!text) return null;

  // Pre-process: detect raw exponent expressions like x^2 or 2^2 if not wrapped in LaTeX
  const preppedText = formatSimpleMathExponents(text);

  // Regex to tokenize math delimiters:
  // 1. $$...$$ (Display math)
  // 2. \[...\] (Display math)
  // 3. \(...\) (Inline math)
  // 4. $...$ (Inline math)
  // 5. `...` (Inline code)
  // 6. **...** (Bold)
  // 7. *...* (Italic)
  const tokenRegex = /(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$(?:[^\$\n]+)\$|`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;

  const parts = preppedText.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;
    const itemKey = `${keyPrefix}-${idx}`;

    // Display math $$...$$
    if (part.startsWith("$$") && part.endsWith("$$") && part.length >= 4) {
      const math = part.slice(2, -2);
      const html = renderLatexHtml(math, true);
      return (
        <span
          key={itemKey}
          className="my-2 block text-center overflow-x-auto select-all"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }

    // Display math \[...\]
    if (part.startsWith("\\[") && part.endsWith("\\]") && part.length >= 4) {
      const math = part.slice(2, -2);
      const html = renderLatexHtml(math, true);
      return (
        <span
          key={itemKey}
          className="my-2 block text-center overflow-x-auto select-all"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }

    // Inline math \(...\)
    if (part.startsWith("\\(") && part.endsWith("\\)") && part.length >= 4) {
      const math = part.slice(2, -2);
      const html = renderLatexHtml(math, false);
      return (
        <span
          key={itemKey}
          className="inline-math inline-block mx-0.5 align-baseline select-all"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }

    // Inline math $...$
    if (part.startsWith("$") && part.endsWith("$") && part.length >= 2) {
      const math = part.slice(1, -1);
      const html = renderLatexHtml(math, false);
      return (
        <span
          key={itemKey}
          className="inline-math inline-block mx-0.5 align-baseline select-all"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }

    // Inline code `...`
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      const code = part.slice(1, -1);
      return (
        <code
          key={itemKey}
          className="bg-slate-100 text-rose-600 font-mono text-[11px] px-1.5 py-0.5 rounded border border-slate-200"
        >
          {code}
        </code>
      );
    }

    // Bold **...**
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      const boldText = part.slice(2, -2);
      return (
        <strong key={itemKey} className="font-bold text-slate-900">
          {renderFormattedInlineText(boldText, `${itemKey}-b`)}
        </strong>
      );
    }

    // Italic *...*
    if (part.startsWith("*") && part.endsWith("*") && part.length >= 2) {
      const italicText = part.slice(1, -1);
      return (
        <em key={itemKey} className="italic text-slate-800">
          {renderFormattedInlineText(italicText, `${itemKey}-i`)}
        </em>
      );
    }

    // Plain text
    return <span key={itemKey}>{part}</span>;
  });
}

export function MarkdownRenderer({ content }) {
  if (!content) return null;

  // Split content by code blocks: ```lang\ncode\n```
  const codeBlockRegex = /```(\w*)\n([\s\S]*?)\n```/g;
  const parts = String(content).split(codeBlockRegex);

  const renderedElements = [];

  for (let i = 0; i < parts.length; i++) {
    if (i % 3 === 0) {
      // Regular text block - split by lines to handle bullet points and paragraphs
      const textBlock = parts[i];
      if (!textBlock) continue;

      const lines = textBlock.split("\n");
      const blockElements = [];

      for (let lIdx = 0; lIdx < lines.length; lIdx++) {
        const line = lines[lIdx];
        const trimmed = line.trim();

        if (!trimmed) {
          // Empty line / paragraph break
          blockElements.push(<div key={`empty-${lIdx}`} className="h-1.5" />);
          continue;
        }

        // Check for bullet list item: "- ..." or "* ..."
        if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
          const bulletContent = trimmed.slice(2);
          blockElements.push(
            <div key={`bullet-${lIdx}`} className="flex items-start gap-2 my-0.5 pl-2">
              <span className="text-indigo-500 font-bold leading-tight mt-0.5">•</span>
              <div className="flex-1 text-slate-700 leading-relaxed">
                {renderFormattedInlineText(bulletContent, `b-${lIdx}`)}
              </div>
            </div>
          );
          continue;
        }

        // Check for numbered list item: "1. ..."
        const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
        if (numMatch) {
          const num = numMatch[1];
          const numContent = numMatch[2];
          blockElements.push(
            <div key={`num-${lIdx}`} className="flex items-start gap-2 my-0.5 pl-2">
              <span className="text-indigo-600 font-bold text-[11px] font-mono leading-tight mt-0.5">{num}.</span>
              <div className="flex-1 text-slate-700 leading-relaxed">
                {renderFormattedInlineText(numContent, `n-${lIdx}`)}
              </div>
            </div>
          );
          continue;
        }

        // Standard paragraph line
        blockElements.push(
          <div key={`line-${lIdx}`} className="leading-relaxed text-slate-700">
            {renderFormattedInlineText(line, `p-${lIdx}`)}
          </div>
        );
      }

      renderedElements.push(
        <div key={`text-block-${i}`} className="space-y-1">
          {blockElements}
        </div>
      );
    } else if (i % 3 === 1) {
      // Code block
      const language = parts[i] || "code";
      const code = parts[i + 1] || "";
      renderedElements.push(
        <CodeBlock key={`code-block-${i}`} language={language} code={code} />
      );
      i++; // Skip the code part since we already consumed it
    }
  }

  return <div className="space-y-2 text-sm text-slate-800">{renderedElements}</div>;
}

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const highlightedHtml = highlightCode(code, language);

  return (
    <div className="my-3 rounded-xl border border-slate-800 bg-slate-900 text-slate-100 overflow-hidden font-mono text-xs shadow-md">
      {/* Code header */}
      <div className="flex items-center justify-between px-4 py-2 bg-slate-950 border-b border-slate-800 text-slate-400 select-none">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
          {language || "code"}
        </span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 hover:text-slate-200 transition-colors py-0.5 px-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              <span className="text-[10px]">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span className="text-[10px]">Copy</span>
            </>
          )}
        </button>
      </div>

      {/* Code body */}
      <div className="p-4 overflow-x-auto whitespace-pre leading-relaxed scrollbar-thin">
        <code
          dangerouslySetInnerHTML={{ __html: highlightedHtml || code }}
          className="block text-slate-100"
        />
      </div>
    </div>
  );
}
