#!/bin/bash

# ============================================================
# FormBuddy V3 – Startup Script
# Starts backend (FastAPI) and frontend (Next.js) in parallel
# ============================================================

set -e

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║         FormBuddy V3 – Starting          ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# ── Check Python ──────────────────────────────────────────
if ! command -v python3 &>/dev/null; then
  echo "❌ Python 3 not found. Please install Python 3.11+"
  exit 1
fi

# ── Check Node ────────────────────────────────────────────
if ! command -v node &>/dev/null; then
  echo "❌ Node.js not found. Please install Node.js 18+"
  exit 1
fi

# ── Backend Setup ─────────────────────────────────────────
echo "📦 Setting up backend..."
cd "$BACKEND_DIR"

# Create virtualenv if not exists
if [ ! -d "venv" ]; then
  echo "  Creating virtual environment..."
  python3 -m venv venv
fi

# Activate
source venv/bin/activate

# Install dependencies
echo "  Installing Python dependencies..."
pip install -q -r requirements.txt

# Create .env if not exists
if [ ! -f ".env" ]; then
  echo "  Creating .env from template..."
  cp "../.env.example" ".env" 2>/dev/null || cat > .env << 'EOF'
DATABASE_URL=postgresql://postgres:Pass12345@localhost:5432/formbuddy_db
SECRET_KEY=formbuddy-local-dev-secret-2024
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=1440
UPLOAD_DIR=./uploads
PROCESSED_DIR=./processed
GENERATED_FORMS_DIR=./generated_forms
BACKEND_HOST=0.0.0.0
BACKEND_PORT=8001
EOF
fi

# Create upload directories
mkdir -p uploads processed generated_forms

echo "  ✅ Backend ready"

# ── Frontend Setup ────────────────────────────────────────
cd "$FRONTEND_DIR"
echo "📦 Setting up frontend..."

if [ ! -d "node_modules" ]; then
  echo "  Installing Node.js dependencies (this may take a moment)..."
  npm install --legacy-peer-deps
fi

echo "  ✅ Frontend ready"

# ── Start Services ────────────────────────────────────────
echo ""
echo "🚀 Starting services..."
echo ""
echo "  Backend  → http://localhost:8001"
echo "  Frontend → http://localhost:3000"
echo "  API Docs → http://localhost:8001/docs"
echo ""
echo "  Press Ctrl+C to stop both servers"
echo ""

# Start backend in background
cd "$BACKEND_DIR"
source venv/bin/activate
uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload &
BACKEND_PID=$!

# Wait a moment for backend to start
sleep 3

# Start frontend
cd "$FRONTEND_DIR"
npm run dev &
FRONTEND_PID=$!

# Trap Ctrl+C to kill both
cleanup() {
  echo ""
  echo "🛑 Stopping FormBuddy..."
  kill $BACKEND_PID 2>/dev/null
  kill $FRONTEND_PID 2>/dev/null
  echo "✅ Stopped. Goodbye!"
  exit 0
}
trap cleanup SIGINT SIGTERM

# Open browser after a moment
sleep 5
if command -v xdg-open &>/dev/null; then
  xdg-open http://localhost:3000 &
elif command -v open &>/dev/null; then
  open http://localhost:3000 &
fi

# Wait for both processes
wait $BACKEND_PID $FRONTEND_PID
