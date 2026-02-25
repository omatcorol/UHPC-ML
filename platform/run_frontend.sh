#!/bin/bash
# ── UHPC-ML Platform — Next.js Frontend Launcher ─────────────────────────────
# Usage:  bash run_frontend.sh
# Opens:  http://localhost:3000
# Requires the FastAPI backend running on port 8000 first.
# ─────────────────────────────────────────────────────────────────────────────

set -e
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FRONTEND_DIR="$SCRIPT_DIR/nextjs-frontend"

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║       UHPC-ML Next.js Frontend           ║"
echo "╚══════════════════════════════════════════╝"
echo ""
echo "Make sure the FastAPI backend is running:"
echo "  bash $SCRIPT_DIR/run_backend.sh"
echo ""
echo "Starting Next.js dev server on http://localhost:3000 …"
echo "Press Ctrl+C to stop."
echo "──────────────────────────────────────────────"

cd "$FRONTEND_DIR"
npm run dev
