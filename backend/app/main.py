import os
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.database import engine, Base

# Import all models so Alembic / create_all sees them
import app.models  # noqa: F401

from app.routers import forms, tools, chatbot, analytics, auth, mydocs

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Create DB tables on startup (development convenience)."""
    logger.info("Starting FormBuddy backend...")
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    os.makedirs(settings.PROCESSED_DIR, exist_ok=True)
    os.makedirs(settings.GENERATED_FORMS_DIR, exist_ok=True)

    try:
        Base.metadata.create_all(bind=engine)
        logger.info("Database tables ready.")
    except Exception as e:
        logger.warning(f"DB table creation failed (may need DB to be running): {e}")

    # Idempotent column migrations (add new columns to existing tables)
    try:
        from sqlalchemy import text
        with engine.connect() as conn:
            conn.execute(text(
                "ALTER TABLE documents ADD COLUMN IF NOT EXISTS session_id VARCHAR"
            ))
            conn.execute(text(
                "CREATE INDEX IF NOT EXISTS ix_documents_session_id ON documents (session_id)"
            ))
            conn.commit()
        logger.info("Column migrations applied.")
    except Exception as e:
        logger.warning(f"Column migration skipped (DB may not be ready): {e}")

    yield
    logger.info("FormBuddy backend shutting down.")


app = FastAPI(
    title="FormBuddy API",
    description="AI-powered form management platform – OCR, autofill, document tools, and chatbot.",
    version="3.0.0",
    lifespan=lifespan,
)

# CORS – allow Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Static file serving for processed images
processed_dir = os.path.abspath(settings.PROCESSED_DIR)
os.makedirs(processed_dir, exist_ok=True)
app.mount("/files", StaticFiles(directory=processed_dir), name="files")

# Register routers
app.include_router(auth.router)
app.include_router(forms.router)
app.include_router(tools.router)
app.include_router(chatbot.router)
app.include_router(analytics.router)
app.include_router(mydocs.router)


@app.get("/")
def root():
    return {
        "message": "FormBuddy API is running",
        "version": "3.0.0",
        "docs": "/docs",
    }


@app.get("/health")
def health():
    return {"status": "ok", "service": "formbuddy-backend"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host=settings.BACKEND_HOST,
        port=settings.BACKEND_PORT,
        reload=True,
        log_level="info",
    )
