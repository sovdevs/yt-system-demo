#!/usr/bin/env bash
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"

echo "==> Starting demo backend on :8001"
cd "$ROOT"
uv run uvicorn backend.main:app --host 0.0.0.0 --port 8002 --reload &
BACKEND_PID=$!

echo "==> Starting demo frontend on :5180"
cd "$ROOT/frontend"
npm install --silent
npm run dev -- --port 5180 &
FRONTEND_PID=$!

echo ""
echo "  Demo running at http://localhost:5180"
echo "  Press Ctrl+C to stop"
echo ""

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" INT TERM
wait
