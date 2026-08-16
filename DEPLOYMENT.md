# 🚀 Complete Deployment Guide: Vercel (Frontend) + Render (Backend) + Supabase (Database)

This guide walks you step-by-step through deploying the **Socratic AI Learning Platform** to production.

---

## 📋 Overview

| Component | Platform | Primary Task |
| :--- | :--- | :--- |
| **Frontend** | [Vercel](https://vercel.com) | Hosting React + Vite web app |
| **Backend** | [Render](https://render.com) | Hosting FastAPI Python API web service |
| **Database** | [Supabase](https://supabase.com) | Hosting PostgreSQL database |

---

## Step 1: Database Setup on Supabase 🟢

1. **Log in to Supabase**:
   Go to [Supabase](https://supabase.com) and create or select your project.

2. **Get Connection String**:
   - Go to **Project Settings** (gear icon) -> **Database**.
   - Under **Connection string**, select **URI**.
   - Copy the URI. It will look like:
     ```text
     postgresql://postgres.[PROJECT_REF]:[YOUR-PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres
     ```
     *(Or direct connection string `postgresql://postgres:[YOUR-PASSWORD]@db.[PROJECT_REF].supabase.co:5432/postgres`)*
   - **Important**: Replace `[YOUR-PASSWORD]` with your actual database password.

---

## Step 2: Backend Deployment on Render 🟣

### Option A: Using Render Blueprint (Recommended - Automated)

1. Push your latest code to **GitHub**.
2. Log in to [Render Dashboard](https://dashboard.render.com/).
3. Click **New +** -> **Blueprint**.
4. Connect your GitHub repository (`briankihia/AI_Learning_Platform`).
5. Render will automatically read `render.yaml`.
6. Fill in the prompted environment variables:
   - `DATABASE_URL`: Your Supabase connection string from Step 1.
   - `OPENAI_API_KEY`: Your OpenAI API key.
   - `GEMINI_API_KEY`: Your Google Gemini API key.
7. Click **Apply**. Render will build and deploy your service!

### Option B: Manual Web Service Setup

1. In [Render Dashboard](https://dashboard.render.com/), click **New +** -> **Web Service**.
2. Connect your GitHub repository (`briankihia/AI_Learning_Platform`).
3. Configure the service settings:
   - **Name**: `socratic-ai-backend`
   - **Root Directory**: `backend`
   - **Environment**: `Python 3`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. Add **Environment Variables** in the Render Dashboard:
   - `DATABASE_URL` = *(Your Supabase URI from Step 1)*
   - `OPENAI_API_KEY` = *(Your OpenAI API Key)*
   - `GEMINI_API_KEY` = *(Your Gemini API Key)*
   - `JWT_SECRET` = *(Generate a random long secret string)*
   - `JWT_ALGORITHM` = `HS256`
   - `ACCESS_TOKEN_EXPIRE_MINUTES` = `1440`
   - `CORS_ORIGINS` = `*` *(or your Vercel frontend URL once deployed)*
5. Click **Create Web Service**.
6. Copy your deployed Render service URL (e.g. `https://socratic-ai-backend.onrender.com`).

---

## Step 3: Frontend Deployment on Vercel ▲

1. Log in to [Vercel Dashboard](https://vercel.com/dashboard).
2. Click **Add New...** -> **Project**.
3. Import your GitHub repository (`briankihia/AI_Learning_Platform`).
4. Configure Project Settings:
   - **Framework Preset**: `Vite`
   - **Root Directory**: Click **Edit** and set to `frontend`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
5. Expand **Environment Variables**:
   - **Key**: `VITE_API_BASE_URL`
   - **Value**: `https://your-render-backend.onrender.com/api/v1` *(replace with your Render URL from Step 2 + `/api/v1`)*
6. Click **Deploy**.

---

## Step 4: Post-Deployment Verification 🧪

1. **Verify Backend Health**:
   Visit `https://<your-render-app>.onrender.com/` in your browser. You should receive:
   ```json
   {
     "message": "Welcome to Socratic AI Learning Platform API!",
     "docs_url": "/docs",
     "status": "healthy"
   }
   ```
2. **Verify Interactive API Docs**:
   Visit `https://<your-render-app>.onrender.com/docs`.

3. **Verify Frontend**:
   Open your Vercel URL (e.g. `https://your-app.vercel.app`).
   - Register a new account / workspace.
   - Database tables will auto-synchronize on Supabase upon backend startup!

---

## 🔒 Security Best Practices

1. **Update `CORS_ORIGINS` on Render**: Once Vercel deploys, update `CORS_ORIGINS` in your Render Environment Variables from `*` to your exact Vercel URL (e.g., `https://your-app.vercel.app`) for production security.
2. **Supabase Pooler vs Direct**: If using serverless backend instances, use Supabase Transaction Pooler (port `6543`).
