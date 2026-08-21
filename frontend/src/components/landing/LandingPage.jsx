import React, { useState } from "react";
import {
  GraduationCap,
  Sparkles,
  Brain,
  Sliders,
  BarChart3,
  Users,
  BookOpen,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  ChevronRight,
  MessageSquare,
  HelpCircle,
  Award
} from "lucide-react";

export function LandingPage({ onNavigateToAuth }) {
  const [activeTab, setActiveTab] = useState("analogy");
  const [queryInput, setQueryInput] = useState("");

  const handleInputSubmit = (e) => {
    e.preventDefault();
    if (queryInput.trim()) {
      onNavigateToAuth("register", "WorkspaceStudent");
    } else {
      onNavigateToAuth("register", "WorkspaceStudent");
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans relative overflow-x-hidden selection:bg-blue-100 selection:text-blue-900">
      {/* Subtle background pattern */}
      <div
        className="fixed inset-0 pointer-events-none z-0 opacity-[0.03]"
        style={{
          backgroundImage: `radial-gradient(circle at 20% 30%, #2563eb 0px, transparent 1px), radial-gradient(circle at 70% 60%, #4F46E5 0px, transparent 1px), radial-gradient(circle at 40% 80%, #2563eb 0px, transparent 1px)`,
          backgroundSize: "140px 140px, 180px 180px, 110px 110px"
        }}
      />

      <div className="relative z-10 max-w-[1180px] mx-auto px-6 md:px-8">
        {/* Navigation Bar */}
        <nav className="sticky top-0 z-50 bg-white/95 backdrop-blur-md pt-5 pb-4 border-b border-slate-200 mb-8">
          <div className="flex items-center justify-between">
            {/* Brand Logo */}
            <div
              className="flex items-baseline gap-1.5 text-2xl md:text-3xl font-bold cursor-pointer font-serif tracking-tight text-slate-900"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              style={{ fontFamily: "'Fraunces', serif" }}
            >
              <span>SocraticMind</span>
              <em className="not-italic text-blue-600 font-medium">.</em>
            </div>

            {/* Nav Links */}
            <div className="hidden md:flex items-center gap-8 text-[14.5px] text-slate-500">
              <a href="#signature" className="hover:text-slate-900 transition-colors">Explanation Angles</a>
              <a href="#loop" className="hover:text-slate-900 transition-colors">How It Works</a>
              <a href="#rigor" className="hover:text-slate-900 transition-colors">Pedagogical Rigor</a>
              <a href="#workspaces" className="hover:text-slate-900 transition-colors">Workspaces</a>
            </div>

            {/* Auth CTA Buttons */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => onNavigateToAuth("login")}
                className="px-5 py-2 text-[14.5px] font-semibold text-slate-700 border border-slate-200 rounded-full hover:border-slate-400 hover:text-slate-900 transition-all"
              >
                Log in
              </button>
              <button
                onClick={() => onNavigateToAuth("register")}
                className="px-6 py-2.5 text-[14.5px] font-semibold bg-blue-600 text-white rounded-full hover:-translate-y-0.5 transition-all shadow-md flex items-center gap-2 hover:bg-blue-700"
              >
                <span>Try it free</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </nav>

        {/* Hero Section */}
        <section className="pt-12 pb-16 md:pt-20 md:pb-24 grid md:grid-cols-[1.15fr_0.85fr] gap-12 items-center">
          <div>
            <div className="font-mono text-[12.5px] tracking-widest text-blue-600 uppercase flex items-center gap-2.5 mb-5" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
              <span className="h-2 w-2 rounded-full bg-blue-600 shadow-[0_0_0_4px_rgba(37,99,235,0.15)]" />
              <span>AI Tutoring, One Socratic Step at a Time</span>
            </div>

            <h1 className="text-4xl md:text-6xl font-semibold leading-[1.06] tracking-tight font-serif text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>
              Ask again.<br />
              Get a{" "}
              <span className="relative inline-block">
                <em className="not-italic text-blue-600 font-medium">different</em>
                <svg className="absolute -left-[6%] -right-[6%] -bottom-1.5 h-6 w-[112%]" viewBox="0 0 300 26" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M4 16 C 60 6, 120 24, 180 12 S 260 4, 296 14" fill="none" stroke="#2563eb" strokeWidth="4" strokeLinecap="round" />
                </svg>
              </span>{" "}
              hint.
            </h1>

            <p className="mt-6 text-lg text-slate-500 leading-relaxed max-w-[46ch]">
              SocraticMind is the AI tutor that doesn't just auto-complete your homework. Analogy didn't land? Try the step diagram. Diagram too abstract? Here is the formula step. It keeps guiding until it actually clicks.
            </p>

            <div className="mt-8 flex flex-wrap gap-4 items-center">
              <button
                onClick={() => onNavigateToAuth("register", "WorkspaceStudent")}
                className="px-7 py-3.5 bg-blue-600 text-white font-semibold text-[15px] rounded-full hover:-translate-y-0.5 hover:bg-blue-700 transition-all shadow-lg flex items-center gap-2"
              >
                <span>Start learning free</span>
              </button>
              
              <a
                href="#signature"
                className="px-6 py-3.5 border border-slate-200 text-slate-700 hover:border-slate-400 hover:text-slate-900 text-[15px] font-semibold rounded-full transition-all flex items-center gap-2"
              >
                <span>See how it guides ↓</span>
              </a>
            </div>
          </div>

          {/* Hero Live Prompt Box — keep dark as a terminal/demo feel */}
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 shadow-2xl relative overflow-hidden">
            <div className="font-mono text-[11.5px] text-slate-400 uppercase tracking-wider flex justify-between mb-3" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
              <span>Live in SocraticMind</span>
              <span className="text-emerald-400">● Active</span>
            </div>

            <div className="font-mono text-[14px] text-slate-100 bg-slate-800 border border-slate-700 rounded-xl p-3.5 mb-4 leading-relaxed" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
              I'm stuck on: Find the height of the drone when angle is 30° & distance is 200m.
              <span className="inline-block w-1.5 h-3.5 bg-blue-400 ml-1 vertical-middle animate-pulse" />
            </div>

            <div className="space-y-3 font-sans text-[13.5px]">
              <div className="border-l-2 border-emerald-500 pl-3.5 py-1 text-slate-300">
                <b className="text-slate-100 font-semibold block mb-0.5">Socratic Tutor —</b> Think about the photographer, drone, and ground. What geometric shape is formed when height is measured straight up?
              </div>
              <div className="border-l-2 border-blue-400 pl-3.5 py-1 text-slate-300">
                <b className="text-slate-100 font-semibold block mb-0.5">Student —</b> A right-angled triangle!
              </div>
              <div className="border-l-2 border-indigo-400 pl-3.5 py-1 text-slate-300">
                <b className="text-slate-100 font-semibold block mb-0.5">Next Hint —</b> Spot on! With adjacent side (200m) and angle (30°), which ratio (sin, cos, or tan) connects opposite height to adjacent?
              </div>
            </div>
          </div>
        </section>

        {/* Signature Move: Three Explanation Angles */}
        <section id="signature" className="py-20 border-t border-slate-200">
          <div className="max-w-[60ch] mb-12">
            <div className="font-mono text-[12.5px] tracking-widest text-blue-600 uppercase mb-3" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
              The Socratic Signature
            </div>
            <h2 className="text-3xl md:text-4xl font-semibold font-serif leading-tight text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>
              Same problem. Three ways in.
            </h2>
            <p className="mt-3 text-[16.5px] text-slate-500 leading-relaxed">
              Everyone's brain grabs onto something different. Here is how SocraticMind explains finding height with trigonometry—pick the version that clicks for you.
            </p>
          </div>

          <div className="grid md:grid-cols-[220px_1fr] bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-md">
            {/* Tab Rail */}
            <div className="flex flex-row md:flex-col border-b md:border-b-0 md:border-r border-slate-200 p-2.5 gap-1 bg-slate-50">
              <button
                onClick={() => setActiveTab("analogy")}
                className={`flex items-center gap-2.5 text-left font-medium text-[14.5px] px-3.5 py-3 rounded-xl transition-all ${
                  activeTab === "analogy"
                    ? "bg-blue-50 text-blue-700 border border-blue-200"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${activeTab === "analogy" ? "bg-blue-600" : "bg-slate-300"}`} />
                <span>Analogy</span>
              </button>
              <button
                onClick={() => setActiveTab("diagram")}
                className={`flex items-center gap-2.5 text-left font-medium text-[14.5px] px-3.5 py-3 rounded-xl transition-all ${
                  activeTab === "diagram"
                    ? "bg-blue-50 text-blue-700 border border-blue-200"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${activeTab === "diagram" ? "bg-blue-600" : "bg-slate-300"}`} />
                <span>Diagram &amp; Trace</span>
              </button>
              <button
                onClick={() => setActiveTab("code")}
                className={`flex items-center gap-2.5 text-left font-medium text-[14.5px] px-3.5 py-3 rounded-xl transition-all ${
                  activeTab === "code"
                    ? "bg-blue-50 text-blue-700 border border-blue-200"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${activeTab === "code" ? "bg-blue-600" : "bg-slate-300"}`} />
                <span>Formula &amp; Code</span>
              </button>
            </div>

            {/* Tab Content Panels */}
            <div className="p-8 md:p-10 min-h-[320px]">
              {activeTab === "analogy" && (
                <div className="space-y-4">
                  <h3 className="text-2xl font-semibold font-serif text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>The Ladder Against the Wall</h3>
                  <p className="text-slate-600 text-[15.5px] leading-relaxed max-w-[56ch]">Imagine a ladder leaning against a wall. The distance along the ground is your baseline, the wall is the height you want to find, and the angle of elevation tells you how steep the ladder is tilted.</p>
                  <p className="text-slate-600 text-[15.5px] leading-relaxed max-w-[56ch]">The <b className="text-slate-900 font-semibold">tangent function</b> is simply the scale ratio between how high the ladder reaches vs how far out its base sits!</p>
                </div>
              )}
              {activeTab === "diagram" && (
                <div className="space-y-4">
                  <h3 className="text-2xl font-semibold font-serif text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>Step-by-step ratio resolution</h3>
                  <p className="text-slate-600 text-[15.5px] leading-relaxed max-w-[56ch]">Each step isolates one unknown variable, stacking up to the final altitude calculation:</p>
                  <div className="space-y-2 font-mono text-[13px] pt-2 max-w-md" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                    <div className="bg-blue-50 border border-blue-200 text-blue-800 p-2.5 px-4 rounded-lg">1. Identify Knowns → Angle θ = 30°, Adjacent = 200m</div>
                    <div className="bg-blue-50 border border-blue-200 text-blue-800 p-2.5 px-4 rounded-lg ml-4">2. Select Ratio → tan(30°) = Height_Eye / 200</div>
                    <div className="bg-blue-50 border border-blue-200 text-blue-800 p-2.5 px-4 rounded-lg ml-8">3. Calculate Height_Eye → 200 * tan(30°) = 115.47m</div>
                    <div className="bg-indigo-50 border border-indigo-200 text-indigo-800 p-2.5 px-4 rounded-lg ml-12 font-semibold">4. Total Altitude → 115.47m + Photographer Height (1.8m) = 117.27m</div>
                  </div>
                </div>
              )}
              {activeTab === "code" && (
                <div className="space-y-4">
                  <h3 className="text-2xl font-semibold font-serif text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>Formula &amp; Executable Calculation</h3>
                  <p className="text-slate-600 text-[15.5px] leading-relaxed max-w-[56ch]">The same mathematical principle expressed in code. Notice how we convert degrees to radians before calling tangent:</p>
                  <div className="font-mono text-[13.5px] leading-relaxed bg-slate-900 border border-slate-700 rounded-xl p-5 overflow-x-auto text-slate-300" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                    <span className="text-blue-400">function</span> <span className="text-yellow-300">calculateDroneAltitude</span>(distance, angleDeg, eyeHeight) &#123;<br />
                    &nbsp;&nbsp;<span className="text-slate-500">// Convert angle of elevation to radians</span><br />
                    &nbsp;&nbsp;<span className="text-blue-400">const</span> rad = angleDeg * (Math.PI / 180);<br /><br />
                    &nbsp;&nbsp;<span className="text-slate-500">// Height above eye level = distance * tan(rad)</span><br />
                    &nbsp;&nbsp;<span className="text-blue-400">const</span> heightEye = distance * Math.tan(rad);<br /><br />
                    &nbsp;&nbsp;<span className="text-blue-400">return</span> heightEye + eyeHeight;<br />
                    &#125;<br /><br />
                    <span className="text-slate-500">// Returns 117.27 meters</span><br />
                    calculateDroneAltitude(<span className="text-emerald-400">200</span>, <span className="text-emerald-400">30</span>, <span className="text-emerald-400">1.8</span>);
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* The Learning Loop */}
        <section id="loop" className="py-20">
          <div className="max-w-[60ch] mb-12">
            <div className="font-mono text-[12.5px] tracking-widest text-blue-600 uppercase mb-3" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>The Learning Loop</div>
            <h2 className="text-3xl md:text-4xl font-semibold font-serif leading-tight text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>Ask. Practice. Master.</h2>
            <p className="mt-3 text-[16.5px] text-slate-500 leading-relaxed">Not a passive video course you sit through once—a continuous loop you return to whenever you hit a roadblock.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-0.5 bg-slate-200 border border-slate-200 rounded-2xl overflow-hidden">
            <div className="bg-white p-8">
              <div className="font-mono text-[11.5px] tracking-widest uppercase text-blue-600 mb-4" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>01 / Ask</div>
              <h3 className="text-xl font-semibold font-serif mb-2 text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>Say what's confusing you</h3>
              <p className="text-slate-500 text-[14.5px] leading-relaxed">No complex menus or multiple-choice traps. Ask in whatever plain words or equations you have.</p>
            </div>
            <div className="bg-white p-8">
              <div className="font-mono text-[11.5px] tracking-widest uppercase text-indigo-600 mb-4" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>02 / Practice</div>
              <h3 className="text-xl font-semibold font-serif mb-2 text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>Guided Socratic Hints</h3>
              <p className="text-slate-500 text-[14.5px] leading-relaxed">SocraticMind builds encouraging prompts around the exact logical gap you showed, prompting you to solve the next step yourself.</p>
            </div>
            <div className="bg-white p-8">
              <div className="font-mono text-[11.5px] tracking-widest uppercase text-emerald-600 mb-4" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>03 / Master</div>
              <h3 className="text-xl font-semibold font-serif mb-2 text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>Achieve Authentic Mastery</h3>
              <p className="text-slate-500 text-[14.5px] leading-relaxed">Work through intermediate steps until the concept is locked in—building genuine confidence for exams and real work.</p>
            </div>
          </div>
        </section>

        {/* Pedagogical Rigor Section */}
        <section id="rigor" className="py-20 border-t border-slate-200">
          <div className="max-w-[60ch] mb-12">
            <div className="font-mono text-[12.5px] tracking-widest text-blue-600 uppercase mb-3" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>Pedagogical Oversight</div>
            <h2 className="text-3xl md:text-4xl font-semibold font-serif leading-tight text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>Tailored Rigor Modes for Every Course</h2>
            <p className="mt-3 text-[16.5px] text-slate-500 leading-relaxed">Educators customize AI guidance strictness based on student learning stages and course requirements.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="border border-slate-200 rounded-2xl p-7 bg-white hover:border-emerald-300 hover:shadow-md transition-all">
              <div className="font-mono text-[12px] text-emerald-600 uppercase tracking-widest mb-3" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>● Lenient Rigor</div>
              <h4 className="text-xl font-semibold font-serif mb-2 text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>High-Level Intuition</h4>
              <p className="text-slate-500 text-[14px] leading-relaxed">Accepts conceptual explanations and high-level steps. Ideal for introducing new topics or supporting struggling learners.</p>
            </div>
            <div className="border border-blue-300 rounded-2xl p-7 bg-blue-50/50 shadow-md relative">
              <div className="font-mono text-[12px] text-blue-700 uppercase tracking-widest mb-3 flex items-center justify-between" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                <span>★ Coaching Rigor (Default)</span>
                <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded">Popular</span>
              </div>
              <h4 className="text-xl font-semibold font-serif mb-2 text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>Balanced Support</h4>
              <p className="text-slate-500 text-[14px] leading-relaxed">Provides positive reinforcement for correct steps, isolates mistakes, and prompts reflection on intermediate calculations.</p>
            </div>
            <div className="border border-slate-200 rounded-2xl p-7 bg-white hover:border-red-300 hover:shadow-md transition-all">
              <div className="font-mono text-[12px] text-red-600 uppercase tracking-widest mb-3" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>▲ Strict Rigor</div>
              <h4 className="text-xl font-semibold font-serif mb-2 text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>Mathematical Precision</h4>
              <p className="text-slate-500 text-[14px] leading-relaxed">Enforces notation accuracy and step-by-step mathematical proof before validating final student submissions.</p>
            </div>
          </div>
        </section>

        {/* Workspaces & Tiers Overview */}
        <section id="workspaces" className="py-20 border-t border-slate-200">
          <div className="max-w-[60ch] mb-12">
            <div className="font-mono text-[12.5px] tracking-widest text-blue-600 uppercase mb-3" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>Workspaces &amp; Portals</div>
            <h2 className="text-3xl md:text-4xl font-semibold font-serif leading-tight text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>Choose your entry point</h2>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="border border-slate-200 rounded-2xl p-6 bg-white flex flex-col justify-between hover:border-blue-300 hover:shadow-md transition-all">
              <div>
                <span className="font-mono text-[11px] text-blue-600 uppercase tracking-wider block mb-2" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>For School Students</span>
                <h3 className="text-xl font-semibold font-serif mb-2 text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>Student Portal</h3>
                <p className="text-slate-500 text-[13.5px] mb-6">Join your teacher's workspace to access assigned worksheets with Socratic feedback.</p>
              </div>
              <button onClick={() => onNavigateToAuth("register", "WorkspaceStudent")} className="w-full py-2.5 bg-blue-600 text-white text-[13.5px] font-semibold rounded-full hover:bg-blue-700 transition-all">Join Student Workspace</button>
            </div>
            <div className="border border-slate-200 rounded-2xl p-6 bg-white flex flex-col justify-between hover:border-emerald-300 hover:shadow-md transition-all">
              <div>
                <span className="font-mono text-[11px] text-emerald-600 uppercase tracking-wider block mb-2" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>For Independent Learners</span>
                <h3 className="text-xl font-semibold font-serif mb-2 text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>Self-Guided Vault</h3>
                <p className="text-slate-500 text-[13.5px] mb-6">Upload your own problem sets, practice independently, and build self-confidence.</p>
              </div>
              <button onClick={() => onNavigateToAuth("register", "IndividualStudent")} className="w-full py-2.5 border border-slate-200 text-slate-700 text-[13.5px] font-semibold rounded-full hover:border-emerald-400 hover:text-emerald-700 transition-all">Start Self-Guided</button>
            </div>
            <div className="border border-blue-200 rounded-2xl p-6 bg-blue-50/40 flex flex-col justify-between shadow-md">
              <div>
                <span className="font-mono text-[11px] text-blue-700 uppercase tracking-wider block mb-2" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>For Educators</span>
                <h3 className="text-xl font-semibold font-serif mb-2 text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>Teacher Workspace</h3>
                <p className="text-slate-500 text-[13.5px] mb-6">Publish assignments, set rigor rules, track student mastery trends, and allocate AI credits.</p>
              </div>
              <button onClick={() => onNavigateToAuth("register", "Teacher")} className="w-full py-2.5 bg-blue-600 text-white text-[13.5px] font-semibold rounded-full hover:bg-blue-700 transition-all">Teacher Registration</button>
            </div>
            <div className="border border-slate-200 rounded-2xl p-6 bg-white flex flex-col justify-between hover:border-red-300 hover:shadow-md transition-all">
              <div>
                <span className="font-mono text-[11px] text-red-600 uppercase tracking-wider block mb-2" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>For Administrators</span>
                <h3 className="text-xl font-semibold font-serif mb-2 text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>Super Admin</h3>
                <p className="text-slate-500 text-[13.5px] mb-6">Manage institution subscription tiers, system-wide analytics, and token limits.</p>
              </div>
              <button onClick={() => onNavigateToAuth("login")} className="w-full py-2.5 border border-slate-200 text-slate-700 text-[13.5px] font-semibold rounded-full hover:border-slate-400 transition-all">Admin Sign In</button>
            </div>
          </div>
        </section>

        {/* Proof & Stats Section */}
        <section className="py-20 border-t border-slate-200 border-b bg-slate-50 -mx-6 md:-mx-8 px-6 md:px-8">
          <div className="max-w-[1180px] mx-auto grid md:grid-cols-2 gap-12 items-center">
            <div className="flex gap-10">
              <div>
                <b className="block font-serif font-bold text-4xl md:text-5xl text-blue-600" style={{ fontFamily: "'Fraunces', serif" }}>94%</b>
                <span className="text-[13.5px] text-slate-500 block mt-2 max-w-[20ch]">said SocraticMind explained a topic that confused them for weeks</span>
              </div>
              <div>
                <b className="block font-serif font-bold text-4xl md:text-5xl text-indigo-600" style={{ fontFamily: "'Fraunces', serif" }}>3.2×</b>
                <span className="text-[13.5px] text-slate-500 block mt-2 max-w-[20ch]">higher retention compared to passive answer generator engines</span>
              </div>
            </div>
            <blockquote className="font-serif italic text-xl md:text-2xl text-slate-700 leading-relaxed" style={{ fontFamily: "'Fraunces', serif" }}>
              "I'd read the trigonometry chapter four times. SocraticMind drew out the right-triangle ratio step-by-step and it finally sat right."
              <footer className="mt-4 font-sans not-italic text-sm text-slate-400 font-medium">— Priya, learning calculus on SocraticMind</footer>
            </blockquote>
          </div>
        </section>

        {/* Final CTA Bar */}
        <section className="py-24 text-center">
          <h2 className="text-3xl md:text-5xl font-semibold font-serif leading-tight max-w-[18ch] mx-auto mb-8 text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>
            Stuck on a problem right now?
          </h2>
          <form onSubmit={handleInputSubmit} className="max-w-[540px] mx-auto flex flex-col sm:flex-row gap-3 bg-white border border-slate-200 rounded-2xl sm:rounded-full p-2 pl-6 shadow-md">
            <input
              type="text"
              placeholder="Ask SocraticMind — try 'how do I find the hypotenuse?'"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              className="flex-1 bg-transparent border-none text-slate-800 font-mono text-[14.5px] focus:outline-none placeholder:text-slate-400"
              style={{ fontFamily: "'IBM Plex Mono', monospace" }}
            />
            <button type="submit" className="px-6 py-3 bg-blue-600 text-white font-semibold text-[14.5px] rounded-full hover:bg-blue-700 transition-all shrink-0">
              Ask SocraticMind, free
            </button>
          </form>
        </section>

        {/* Footer */}
        <footer className="border-t border-slate-200 py-9">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4 text-[13.5px] text-slate-500">
            <div className="font-serif font-bold text-xl text-slate-900" style={{ fontFamily: "'Fraunces', serif" }}>
              SocraticMind<em className="not-italic text-blue-600">.</em>
            </div>
            <div className="flex gap-6">
              <button onClick={() => onNavigateToAuth("login")} className="hover:text-slate-900 transition-colors">Sign In</button>
              <button onClick={() => onNavigateToAuth("register")} className="hover:text-slate-900 transition-colors">Register</button>
            </div>
            <div className="font-mono text-[13px]" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
              © {new Date().getFullYear()} SocraticMind AI
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
