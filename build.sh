#!/usr/bin/env bash
# Build frontend into backend/static/ for single-binary deployment
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"

echo "==> Building frontend..."
cd "$ROOT/frontend"
npm install
npm run build   # vite.config.ts outputs to ../backend/static

echo "==> Build complete — deploy demo/backend/ to Render"
echo "    Start command: uv run uvicorn main:app --host 0.0.0.0 --port \$PORT"
