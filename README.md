# FormBuddy V3 – AI Form Management Platform

> Local-first AI application for OCR, automatic form building, smart autofill, document tools, and chatbot.

---

## Features

| Feature | Description |
|---|---|
| 📂 **Form Builder** | Upload scanned forms → OCR + CV detects all fields automatically |
| ✍️ **Auto-Fill** | Paste extracted document data → fields fill instantly |
| 🔍 **OCR Extraction** | Extract text from any image or PDF |
| 📐 **Image Resize** | Resize images to any dimension (passport photo, etc.) |
| 🗜️ **Image Compress** | Reduce file size with quality control |
| 📄 **PDF → Image** | Convert PDF pages to JPG images |
| 💬 **AI Chatbot** | Ask anything about forms and documents |
| 📊 **Analytics** | Usage charts — bar, line, pie with Recharts |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | FastAPI + Python 3.11 |
| Database | PostgreSQL |
| ORM | SQLAlchemy 2.0 |
| Migrations | Alembic |
| OCR | EasyOCR (with mock fallback) |
| CV | OpenCV |
| Image | Pillow |
| PDF | pdf2image + poppler |
| Frontend | Next.js 14 (App Router) |
| Charts | Recharts |
| Auth | JWT (python-jose + passlib) |

---

## Quick Start (Recommended)

```bash
cd /home/anveshna/Desktop/formbuddy_complete

# Make startup script executable
chmod +x run.sh

# Run everything (backend + frontend)
./run.sh
```

The script will:
1. Create a Python virtual environment
2. Install all backend dependencies
3. Install frontend Node modules
4. Start the FastAPI backend on **http://localhost:8000**
5. Start the Next.js frontend on **http://localhost:3000**
6. Automatically open your browser

---

## Manual Setup

### Prerequisites

- Python 3.11+
- Node.js 18+
- PostgreSQL 14+
- `poppler-utils` for PDF conversion

```bash
# Ubuntu/Debian
sudo apt install poppler-utils

# macOS
brew install poppler
```

### 1. Database Setup

```sql
-- Connect to PostgreSQL
psql -U postgres

-- Create database
CREATE DATABASE formbuddy_db;
\q
```

### 2. Backend Setup

```bash
cd backend

# Create virtual environment
python3 -m venv venv
source venv/bin/activate       # Linux/macOS
# venv\Scripts\activate        # Windows

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp ../.env.example .env
# Edit .env and set your DATABASE_URL, SECRET_KEY

# Run Alembic migrations (optional – tables auto-created on startup)
alembic upgrade head

# Start backend
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Backend will be available at: **http://localhost:8000**  
API docs (Swagger): **http://localhost:8000/docs**

### 3. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install --legacy-peer-deps

# Start development server
npm run dev
```

Frontend will be available at: **http://localhost:3000**

---

## Environment Variables

Copy `.env.example` to `backend/.env`:

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `postgresql://postgres:password@localhost:5432/formbuddy_db` | PostgreSQL connection string |
| `SECRET_KEY` | — | JWT signing secret (change in production!) |
| `ALGORITHM` | `HS256` | JWT algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `1440` | Token expiry (24 hours) |
| `UPLOAD_DIR` | `./uploads` | File upload directory |
| `PROCESSED_DIR` | `./processed` | Processed output directory |

---

## Project Structure

```
formbuddy_complete/
├── run.sh                          ← One-command startup
├── .env.example                    ← Environment template
├── README.md
│
├── backend/
│   ├── requirements.txt
│   ├── alembic.ini
│   ├── alembic/
│   │   ├── env.py
│   │   └── versions/
│   │       └── 001_initial.py
│   └── app/
│       ├── main.py                 ← FastAPI entry point
│       ├── config.py               ← Pydantic Settings
│       ├── database.py             ← SQLAlchemy engine
│       ├── models/
│       │   ├── user.py
│       │   ├── form.py
│       │   └── document.py
│       ├── routers/
│       │   ├── auth.py             ← POST /auth/login, /auth/register
│       │   ├── forms.py            ← POST /forms/upload, GET /forms, etc.
│       │   ├── tools.py            ← POST /tools/ocr, /resize, etc.
│       │   ├── chatbot.py          ← POST /chat
│       │   └── analytics.py        ← GET /analytics
│       ├── services/
│       │   ├── ocr_service.py
│       │   ├── layout_detection_service.py
│       │   ├── form_builder_service.py
│       │   ├── autofill_service.py
│       │   ├── chatbot_service.py
│       │   └── analytics_service.py
│       └── utils/
│           ├── image_utils.py
│           └── pdf_utils.py
│
└── frontend/
    ├── package.json
    ├── next.config.js
    ├── tsconfig.json
    └── src/
        ├── app/
        │   ├── layout.tsx           ← Root layout + Sidebar
        │   ├── globals.css          ← Design system
        │   ├── page.tsx             ← Redirects to /dashboard
        │   ├── login/page.tsx
        │   ├── dashboard/page.tsx
        │   ├── forms/
        │   │   ├── page.tsx         ← Forms list
        │   │   └── [id]/page.tsx    ← Form detail + autofill
        │   ├── tools/page.tsx
        │   ├── chat/page.tsx
        │   └── analytics/page.tsx
        ├── components/
        │   └── ui/Sidebar.tsx
        └── lib/
            └── api.ts               ← All API calls
```

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/auth/register` | Register new user |
| `POST` | `/auth/login` | Login, returns JWT |
| `POST` | `/forms/upload` | Upload form image/PDF |
| `GET` | `/forms` | List all forms |
| `GET` | `/forms/{id}` | Get form + fields |
| `POST` | `/forms/{id}/autofill` | Autofill from profile data |
| `POST` | `/forms/{id}/submit` | Submit filled form |
| `DELETE` | `/forms/{id}` | Delete form |
| `POST` | `/tools/ocr` | OCR text extraction |
| `POST` | `/tools/resize` | Resize image |
| `POST` | `/tools/compress` | Compress image |
| `POST` | `/tools/pdf-to-image` | PDF to JPEG pages |
| `POST` | `/chat` | Chatbot message |
| `GET` | `/analytics` | Analytics data |
| `GET` | `/health` | Health check |

Full interactive docs: **http://localhost:8000/docs**

---

## Troubleshooting

**"EasyOCR not loading"** — The first run downloads OCR models (~200MB). A mock fallback is used automatically while models load.

**"PDF conversion failed"** — Install poppler: `sudo apt install poppler-utils`

**"Cannot connect to PostgreSQL"** — Ensure PostgreSQL is running and `DATABASE_URL` in `.env` is correct. The app creates tables automatically on startup.

**"Port 8000 in use"** — Kill existing process: `fuser -k 8000/tcp`

**"Port 3000 in use"** — Use: `PORT=3001 npm run dev`

---

## Future SaaS Migration

The architecture is already SaaS-ready:

- PostgreSQL → no changes needed (just point to cloud DB)
- File storage → swap local dirs for S3/GCS
- Auth → add multi-tenant logic to JWT middleware
- Deploy backend → Docker + cloud container service
- Deploy frontend → Vercel / Netlify

---

## License

MIT – Free to use and modify.
