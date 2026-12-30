# Deployment Guide — Render (24/7 Backend + SQLite) & Vercel (Frontend)

## 1. Push Clean Code to GitHub

Ensure `.env` and `backend/data/*.db` are excluded via [.gitignore](../.gitignore), and never put real secrets in `.env.example`.

```powershell
git add .
git commit -m "Configure 24/7 Render deployment and Vercel frontend integration"
git push -u origin main
```

---

## 2. Backend Deployment on Render (24/7 Options)

BriefReady includes a root [render.yaml](../render.yaml) Blueprint pinned to **Python 3.13** (`backend/.python-version`).

### Option A — True 24/7 + Persistent SQLite (Recommended)
Render's **Starter** plan never spins down from inactivity and supports a **Persistent Disk** so saved SQLite briefs survive redeploys and restarts:

1. In Render, click **New → Blueprint** and select `RudrakshRakeshZodage/BRIEFREADY`.
2. Render reads [render.yaml](../render.yaml) automatically:
   - **Plan:** `starter` (always-on 24/7)
   - **Persistent Disk:** `briefready-sqlite` mounted at `/var/data` (1 GB)
   - **Root Directory:** `backend`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - **Health Check Path:** `/api/health`
3. Set your Render Environment Variables:
   - `PYTHON_VERSION=3.13`
   - `APP_ENV=production`
   - `GROQ_API_KEY=<your-groq-api-key>` *(Secret)*
   - `GROQ_PRIMARY_MODEL=openai/gpt-oss-120b`
   - `GROQ_FALLBACK_MODEL=openai/gpt-oss-20b`
   - `SQLITE_DB_PATH=/var/data/briefready.db`
   - `CORS_ORIGINS=https://<your-vercel-app>.vercel.app`
   - `CORS_ORIGIN_REGEX=https://.*\.vercel\.app`
   - `RATE_LIMIT_RPM=12`

### Option B — Free Tier ($0) + 24/7 Keep-Alive Ping
Render's Free web service spins down after **15 minutes** without HTTP traffic and uses an ephemeral filesystem (meaning SQLite data resets whenever Render restarts or redeploys). To run on the Free plan while keeping the API awake:

1. Create a **New → Web Service** (Root Directory: `backend`, Runtime: `Python 3`), or remove `plan: starter` and `disk:` from [render.yaml](../render.yaml), and set `SQLITE_DB_PATH=data/briefready.db`.
2. Add a free external uptime monitor (e.g., **cron-job.org** or **UptimeRobot**) to ping `https://<your-render-service>.onrender.com/api/health` every **10 minutes** (both `GET` and `HEAD` return `200 OK`).
3. Alternatively, this repo includes [.github/workflows/keep-alive.yml](../.github/workflows/keep-alive.yml): in GitHub **Settings → Secrets and variables → Actions → Variables**, add `RENDER_HEALTH_URL=https://<your-render-service>.onrender.com/api/health`. Note that GitHub scheduled cron workflows can experience minor delays at peak times, so a dedicated uptime monitor like UptimeRobot / cron-job.org is more reliable.
   *(Render gives 750 free instance hours per month, which covers 1 service running continuously across a month.)*

---

## 3. Frontend Deployment on Vercel

1. Log in to **Vercel** and click **Add New → Project**.
2. Import `RudrakshRakeshZodage/BRIEFREADY`.
3. Configure Project Settings:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Add the Environment Variable in Vercel:
   - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com` *(no trailing slash)*
5. Click **Deploy**.
6. Once deployed, copy your exact Vercel production URL (e.g., `https://briefready.vercel.app`) into `CORS_ORIGINS` on Render and trigger a quick restart/deploy (Vercel `*.vercel.app` preview URLs are also allowed when `CORS_ORIGIN_REGEX=https://.*\.vercel\.app` is set).

---

## 4. Post-Deployment Verification Checklist

1. Open `https://<your-render-service>.onrender.com/api/health` and confirm `"status": "ok"`, `"groq_configured": true`, `"database_connected": true`.
2. Open your live Vercel URL and confirm the top navbar badge shows **SQLite + Groq Ready**.
3. Run **Try Restaurant Example → Analyse Project Request** and confirm quote highlights, `CONFIRMED`/`UNCLEAR`/`MISSING` badges, `To be confirmed` defaults, `v1 → v2` follow-up resolution, and **Saved Briefs** persistence all work end-to-end.
