import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

// Simple tokenizer to apply basic syntax highlighting
function highlightCode(code, language) {
  if (!code) return "";
  
  // Escape HTML
  let escaped = code
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // Basic JS/Python syntax highlighting using regex replacements
  // Comments
  escaped = escaped.replace(/(\/\/.*|#.*)/g, '<span class="text-slate-400 font-normal">$1</span>');

  // Strings (double quotes)
  escaped = escaped.replace(/(&quot;[\s\S]*?&quot;)/g, '<span class="text-emerald-400">$1</span>');
  // Strings (single quotes)
  escaped = escaped.replace(/('[\s\S]*?')/g, '<span class="text-emerald-400">$1</span>');

  // Keywords
  const keywords = [
    "def", "class", "return", "import", "from", "if", "else", "elif", "for", "while", "in", 
    "try", "except", "const", "let", "var", "function", "await", "async", "print", "console", "log",
    "true", "false", "None", "True", "False", "null", "undefined", "break", "continue"
  ];
  
  keywords.forEach(word => {
    const regex = new RegExp(`\\b(${word})\\b`, "g");
    // Only replace if it is not inside an HTML tag already
    escaped = escaped.replace(regex, (match, p1) => {
      return `<span class="text-indigo-400 font-semibold">${p1}</span>`;
    });
  });

  // Numbers
  escaped = escaped.replace(/\b(\d+)\b/g, '<span class="text-amber-400">$1</span>');

  return escaped;
}

export function MarkdownRenderer({ content }) {
  if (!content) return null;

  // Split content by code blocks: ```lang\ncode\n```
  const parts = content.split(/```(\w*)\n([\s\S]*?)\n```/g);
  
  const renderedElements = [];
  
  for (let i = 0; i < parts.length; i++) {
    // Every 3 parts represent: [text before, language, code, text after...]
    if (i % 3 === 0) {
      // Normal text segment (which might contain inline code like `code`)
      const text = parts[i];
      if (!text) continue;
      
      const inlineParts = text.split(/`([^`]+)`/g);
      const inlineElements = inlineParts.map((inlinePart, idx) => {
        if (idx % 2 === 1) {
          // Inline code
          return (
            <code 
              key={idx} 
              className="bg-slate-100 text-rose-600 font-mono text-xs px-1.5 py-0.5 rounded border border-slate-200"
            >
              {inlinePart}
            </code>
          );
        }
        // Normal text
        return inlinePart;
      });
      
      renderedElements.push(
        <span key={`text-${i}`} className="whitespace-pre-line text-slate-700">
          {inlineElements}
        </span>
      );
    } else if (i % 3 === 1) {
      // Language (e.g. python, javascript)
      const language = parts[i] || "code";
      const code = parts[i + 1] || "";
      
      renderedElements.push(
        <CodeBlock key={`code-${i}`} language={language} code={code} />
      );
      
      // Skip the next index since we processed code here
      i++;
    }
  }

  return <div className="space-y-2">{renderedElements}</div>;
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
          className="flex items-center gap-1 hover:text-slate-200 transition-colors py-0.5 px-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800"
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
