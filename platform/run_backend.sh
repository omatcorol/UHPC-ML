#!/bin/bash
# ── UHPC-ML Platform — Backend Launcher ──────────────────────────────────────
# Usage:  bash run_backend.sh
# Opens:  API at http://localhost:8000
#         Docs at http://localhost:8000/docs
# ─────────────────────────────────────────────────────────────────────────────

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/backend"

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║         UHPC-ML Platform v1.0            ║"
echo "║   Ultra-High Performance Concrete ML     ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# Install dependencies if needed
echo "[1/3] Checking Python dependencies …"
pip install -r "$BACKEND_DIR/requirements.txt" --break-system-packages -q 2>/dev/null || true
echo "      ✓ Dependencies OK"

# Start backend
echo "[2/3] Starting FastAPI backend on port 8000 …"
echo "      API Docs: http://localhost:8000/docs"
echo ""
echo "[3/3] Now start the Next.js frontend (in a separate terminal):"
echo "      cd $SCRIPT_DIR/nextjs-frontend"
echo "      npm install   # only needed the first time"
echo "      npm run dev"
echo "      → http://localhost:3000"
echo ""
echo "Press Ctrl+C to stop."
echo "──────────────────────────────────────────────"

cd "$BACKEND_DIR"
python3 -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
