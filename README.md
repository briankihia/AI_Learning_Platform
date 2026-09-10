# SocraticMind 🦉 — AI Personal Academic Trainer

> An adaptive, AI-first learning platform and personal academic trainer powered by **Bayesian Knowledge Tracing (BKT)**, **Socratic Inquiry**, and **Google Gemini 2.5 Flash**.

---

## 🌟 Overview

**SocraticMind** transforms traditional homework and worksheet practice into a personalized, high-retention coaching experience. Instead of just giving answers, the system acts as a **Personal Academic Trainer** that learns each student's unique cognitive graph, tracks concept mastery, repairs blindspots through spaced repetition, and personalizes explanations using the student's personal interests (gaming, sports, space, etc.).

---

## ⚡ Key Features

### 1. 🧠 Dynamic Cognitive Knowledge Graph & BKT Engine
- **Bayesian Knowledge Tracing (BKT)**: Updates probability of mastery $P(L)$ on every problem attempt using parameters $P(L_0), P(T), P(G), P(S)$.
- **Spaced Repetition Scheduler**: Computes exponential forgetting-curve review intervals ($1 \to 3 \to 7 \to 14 \to 30$ days).
- **Cognitive Blindspots Vault**: Automatically logs persistent misconception patterns and cognitive traps for targeted intervention.

### 2. 🎭 Customizable Coach Personas & Analogy Anchors
- **4 Selectable Coaching Personas**:
  - 🦉 **Sophia (Mentor)**: Warm, exploratory Socratic questioning leading to self-realization.
  - ⚡ **Marcus (Coach)**: High-intensity, direct, performance-focused feedback.
  - 🎨 **Eli (Storyteller)**: Translates abstract formulas into everyday sports, gaming, and real-world mechanics.
  - 🌱 **Aria (Patient Guide)**: Breaks complex proofs into tiny, low-anxiety micro-steps.
- **Personal Analogy Anchors**: Students customize hobby tags (*Gaming, Basketball, Music, Space, Chess*) that the AI weaves into explanations.

### 3. 🏋️‍♂️ 3-Stage Daily Cognitive Workouts
- **Personalized Daily Routine**:
  1. **Stage 1: Spaced Retrieval Warm-Up** (Active recall on concepts due for review).
  2. **Stage 2: Weak-Spot Core Drill** (Targeted drill directly addressing active blindspots).
  3. **Stage 3: Boss Synthesis Challenge** (Multi-step synthesis problem with bonus $+50$ XP).
- **Interactive Workout Player**: Live evaluation, Socratic hint drawers, XP rewards, and level progression.

### 4. 🎓 Teach-the-AI (Feynman Technique) Arena
- Turn the tables! The student teaches an AI peer (*Alex - Curious Beginner*, *Jordan - Confused Classmate*, or *Sam - Skeptical Peer*).
- The AI asks clarifying questions and evaluates intuition, scoring the student ($0 - 100$) and awarding mastery boosts.

### 5. 🎯 Exam Readiness Forecaster
- Evaluates weighted concept mastery against target exam dates (e.g. AP Calculus, SAT Math).
- Computes readiness percentage, countdown timers, estimated study hours needed, and pacing status.

### 6. 📐 Rich Mathematical Typesetting (KaTeX)
- Native rendering of LaTeX math formulas ($\( ... \)$, $\$ ... \$$), fractions, roots, matrices, and formatted superscripts ($x^2, 3x^2$).

### 7. 🏫 Multi-Tenant Workspace Architecture
- **SuperAdmin**: System-wide analytics, tenant workspaces, and subscription tier management.
- **Teacher**: Assignment creation, PDF key parsing, live student activity monitoring, and misconception heatmaps.
- **Workspace Student**: Classroom assignments with instant Socratic coaching and personal trainer hub.
- **Individual Student**: Self-guided worksheet uploads, PDF parsing, practice vault, and personal trainer.

---

## 🛠️ Tech Stack

### Backend
- **Framework**: [FastAPI](https://fastapi.tiangolo.com/) (Python 3.11+)
- **ORM & DB**: [SQLModel](https://sqlmodel.tiangolo.com/) + [SQLAlchemy Async](https://docs.sqlalchemy.org/) with SQLite (`aiosqlite`) / PostgreSQL
- **AI Integration**: [Google Gemini 2.5 Flash](https://deepmind.google/technologies/gemini/) (via `google.generativeai` / `google.genai`)
- **Authentication**: OAuth2 Password Flow + JWT Bearer Tokens
- **Testing**: [Pytest](https://pytest.org/) + `pytest-asyncio` (28 automated test suites)

### Frontend
- **Framework**: [React 19](https://react.dev/) + [Vite](https://vitejs.dev/)
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com/)
- **Math Rendering**: [KaTeX](https://katex.org/)
- **Icons**: [Lucide React](https://lucide.dev/)

---

## 🚀 Quick Start Guide

### Prerequisites
- Python 3.11 or higher
- Node.js 18 or higher (with `npm`)
- Git

---

### 1. Clone the Repository
```bash
git clone https://github.com/briankihia/AI_Learning_Platform.git
cd AI_Learning_Platform
```

---

### 2. Backend Setup
```bash
# Navigate to backend
cd backend

# Create virtual environment
python -m venv venv

# Activate virtual environment
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# macOS/Linux:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env
# Open .env and add your GEMINI_API_KEY and JWT_SECRET
```

#### Run Backend Server
```bash
python -m uvicorn app.main:app --host 127.0.0.1 --port 8005 --reload
```
API Documentation will be available at: `http://127.0.0.1:8005/docs`

#### Run Backend Test Suite
```bash
$env:PYTHONPATH="."; pytest
```

---

### 3. Frontend Setup
```bash
# In a new terminal, navigate to frontend
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev -- --host 127.0.0.1 --port 5173
```
Frontend App will be available at: `http://127.0.0.1:5173`

---

## 🔑 Default Demo Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| **Individual Student** | `brianjohnkiama@gmail.com` | `password123` |
| **Classroom Student** | `student1@gmail.com` | `password123` |
| **Teacher** | `teacher1@gmail.com` | `password123` |
| **SuperAdmin** | `admin@socraticmind.com` | `password123` |

---

## 📁 Project Structure

```
Education_platform/
├── backend/
│   ├── app/
│   │   ├── core/           # Security, auth, dependencies
│   │   ├── models/         # SQLModel database schemas
│   │   ├── routers/        # API route handlers (auth, trainer, socratic, assignments, workspaces)
│   │   ├── schemas/        # Pydantic request & response models
│   │   ├── services/       # AI Engine, Trainer Service, PDF Parser
│   │   └── tests/          # 28 Pytest test suites
│   ├── .env.example        # Environment variable template
│   ├── pytest.ini          # Pytest configuration
│   └── requirements.txt    # Python dependencies
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── auth/       # Auth & login pages
│   │   │   ├── layout/     # Navigation & header
│   │   │   ├── portals/    # TrainerHub, StudentPortal, SelfGuidedPortal, TeacherWorkspace, SuperAdmin
│   │   │   └── ui/         # FeynmanModal, Card, Button, MathToolbar, MarkdownRenderer
│   │   ├── context/        # Auth Context
│   │   ├── services/       # API client SDK
│   │   ├── App.jsx         # Role-based dashboard container
│   │   └── main.jsx        # Entrypoint with KaTeX styles
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
└── README.md
```

---

## 📄 License
This project is open-source under the [MIT License](LICENSE).
