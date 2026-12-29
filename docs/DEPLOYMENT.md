# Deployment Guide — Render (Backend + SQLite) & Vercel (Frontend)

## 1. Push Repository to GitHub

Ensure `.env` and `backend/data/*.db` are excluded via `.gitignore` (already configured), then push to GitHub:

```powershell
git add .
git commit -m "Implement BriefReady Round 2 full-stack application with SQLite persistence"
git push -u origin main
```

---

## 2. Backend Deployment on Render

BriefReady includes a root [render.yaml](../render.yaml) Blueprint.

1. Log in to **Render** and select **New → Blueprint** (or **New → Web Service**).
2. Connect the GitHub repository `RudrakshRakeshZodage/BRIEFREADY`.
3. Configure service settings (auto-detected if using `render.yaml`):
   - **Root Directory:** `backend`
   - **Runtime:** Python 3
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - **Health Check Path:** `/api/health`
4. Set Environment Variables on Render:
   - `APP_ENV=production`
   - `GROQ_API_KEY=<your-groq-api-key>` (Mark as Secret)
   - `GROQ_PRIMARY_MODEL=openai/gpt-oss-120b`
   - `GROQ_FALLBACK_MODEL=openai/gpt-oss-20b`
   - `SQLITE_DB_PATH=data/briefready.db` (or `/var/data/briefready.db` if attaching a Render Persistent Disk)
   - `CORS_ORIGINS=https://your-project.vercel.app` (update after deploying Vercel)
   - `RATE_LIMIT_RPM=12`

> **SQLite Note for Render Free Tier:** Render's free web service filesystem is ephemeral across deploys/restarts. For persistent SQLite storage in production, attach a Render Disk mounted at `/var/data` and set `SQLITE_DB_PATH=/var/data/briefready.db`.

---

## 3. Frontend Deployment on Vercel

1. Log in to **Vercel** and click **Add New → Project**.
2. Import the `BRIEFREADY` GitHub repository.
3. Configure Project Settings:
   - **Root Directory:** `frontend`
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Add Environment Variable on Vercel:
   - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com` (no trailing slash)
5. Deploy!
6. Copy your live Vercel URL (e.g., `https://briefready.vercel.app`) and add it to `CORS_ORIGINS` on Render, then redeploy or restart Render so CORS allows browser requests from Vercel.

---

## 4. Post-Deployment Verification Checklist

1. Visit `https://<your-render-service>.onrender.com/api/health` and confirm `"status": "ok"`, `"groq_configured": true`, `"database_connected": true`.
2. Open your Vercel URL and confirm the top navbar badge shows **SQLite + Groq Ready**.
3. Click **Try Restaurant Example → Analyse Project Request** and verify:
   - Quote highlights appear on the left pane
   - Requirements classify into `CONFIRMED`, `UNCLEAR`, and `MISSING`
   - Brief timeline & budget show `To be confirmed`
   - Brief edits and deliverable checkboxes persist in **Saved Briefs** across page reloads
