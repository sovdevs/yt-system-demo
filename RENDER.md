# Deploying yt-system-demo on Render.com

The demo is a self-contained FastAPI + React app. It runs from its own GitHub repo
(just the `demo/` directory — not the full yt-system project).

## Step 1 — Create the GitHub repo

Go to [github.com](https://github.com) → New repository → name it `yt-system-demo` →
do **not** add a README. Then push from the `demo/` directory:

```bash
cd /Users/vmac/prog/PY/yt-system/demo
git init
git add -A
git commit -m "Initial demo deployment"
git remote add origin https://github.com/YOUR_USERNAME/yt-system-demo.git
git push -u origin main
```

## Step 2 — Deploy on Render

1. Go to [render.com](https://render.com) → **New** → **Web Service**
2. Connect your GitHub account → select the `yt-system-demo` repo
3. Render will detect `render.yaml` automatically and pre-fill settings
4. Click **Create Web Service** — no env vars needed (the demo has no secrets)

Build takes ~3–5 minutes (uv installs Python deps, npm builds the React frontend).
You'll get a URL like `https://yt-system-demo.onrender.com`.

## Cost

| Item | Cost |
|---|---|
| Starter plan (512 MB RAM, always-on) | $7.00/month |
| **Total** | **$7.00/month** |

The free tier sleeps after 15 min of inactivity — use Starter for a demo that needs
to stay responsive.

## Re-deploying after changes

```bash
cd /Users/vmac/prog/PY/yt-system/demo
git add -A
git commit -m "your message"
git push
```

Render auto-deploys on every push to `main`.

## What happens on the server

- **Python deps**: installed from `pyproject.toml` via `uv sync`
- **Frontend**: built by Vite into `backend/static/` during the build step
- **Serving**: FastAPI serves the built React app at `/` and the API at `/api/demo/…`
- **State**: fully in-memory (jobs, logs, pending confirmations) — resets on restart, which is fine for a demo
- **Scenarios**: loaded from `scenarios/*.json` at request time

## If the build fails on the frontend step

Render's Python build image may not have Node.js available. If the build fails at
`npm install`, fall back to committing the pre-built frontend:

```bash
cd /Users/vmac/prog/PY/yt-system/demo
./build.sh          # builds frontend into backend/static/
# edit .gitignore: remove the "backend/static/" line
git add backend/static/
git commit -m "Add pre-built frontend"
git push
```

Then remove the frontend build lines from `render.yaml`:
```yaml
buildCommand: |
  pip install uv
  uv sync
```
