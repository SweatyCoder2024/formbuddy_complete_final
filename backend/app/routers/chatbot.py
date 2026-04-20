import uuid
import os
import logging
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form as FormParam
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.document import ChatMessage, Document
from app.services.chatbot_service import get_chatbot_response
from app.services.ocr_service import extract_text_from_image
from app.config import settings

router = APIRouter(prefix="/chat", tags=["chatbot"])
logger = logging.getLogger(__name__)


class ChatRequest(BaseModel):
    message: str
    session_id: Optional[str] = None
    document_ids: Optional[List[str]] = None  # IDs of docs uploaded via /chat/upload-docs


class ChatMessageOut(BaseModel):
    role: str
    content: str
    created_at: Optional[str] = None


@router.post("")
def chat(request: ChatRequest, db: Session = Depends(get_db)):
    """Send a message to the chatbot and get a response."""
    if not request.message or not request.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    session_id = request.session_id or str(uuid.uuid4())

    # Get conversation history for context
    history = (
        db.query(ChatMessage)
        .filter(ChatMessage.session_id == session_id)
        .order_by(ChatMessage.created_at.desc())
        .limit(10)
        .all()
    )
    history_dicts = [{"role": m.role, "content": m.content} for m in reversed(history)]

    # Build document context from explicitly referenced doc IDs OR all session docs
    document_context = ""
    doc_ids = request.document_ids or []

    if doc_ids:
        docs = db.query(Document).filter(Document.id.in_(doc_ids)).all()
    else:
        # Automatically use all documents uploaded in this session
        docs = (
            db.query(Document)
            .filter(Document.session_id == session_id)
            .all()
        )

    if docs:
        parts = []
        for doc in docs:
            if doc.raw_text and doc.raw_text.strip():
                parts.append(f"--- {doc.original_filename} ---\n{doc.raw_text.strip()}")
        document_context = "\n\n".join(parts)

    # Generate response
    response_text = get_chatbot_response(request.message, history_dicts, document_context)

    # Save to DB
    user_msg = ChatMessage(session_id=session_id, role="user", content=request.message)
    bot_msg = ChatMessage(session_id=session_id, role="assistant", content=response_text)
    db.add(user_msg)
    db.add(bot_msg)
    db.commit()

    return {
        "session_id": session_id,
        "message": response_text,
        "role": "assistant",
    }


@router.post("/upload-docs")
async def upload_docs_for_chat(
    session_id: str = FormParam(...),
    files: List[UploadFile] = File(...),
    db: Session = Depends(get_db),
):
    """
    Upload one or more documents into a chat session.
    Runs OCR on each file, stores raw_text in Document rows,
    and returns a summary so the frontend can show which files were processed.
    """
    if not files:
        raise HTTPException(status_code=400, detail="No files provided.")

    allowed_types = {"image/jpeg", "image/jpg", "image/png", "application/pdf"}
    results = []

    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    os.makedirs(settings.PROCESSED_DIR, exist_ok=True)

    for upload in files:
        if upload.content_type not in allowed_types:
            results.append({
                "filename": upload.filename,
                "error": f"Unsupported type: {upload.content_type}",
            })
            continue

        # Save file
        from pathlib import Path
        ext = Path(upload.filename).suffix
        unique_name = f"{uuid.uuid4()}{ext}"
        file_path = os.path.join(settings.UPLOAD_DIR, unique_name)
        file_bytes = await upload.read()
        with open(file_path, "wb") as f:
            f.write(file_bytes)

        # If PDF, convert first page to image for OCR
        image_path = file_path
        if upload.content_type == "application/pdf":
            try:
                from app.utils.pdf_utils import pdf_to_images
                pages = pdf_to_images(file_path, settings.PROCESSED_DIR)
                if pages:
                    image_path = pages[0]
            except Exception as e:
                logger.warning(f"PDF conversion failed for {upload.filename}: {e}")

        # Run OCR
        raw_text = ""
        try:
            ocr_result = extract_text_from_image(image_path)
            raw_text = ocr_result.get("full_text", "")
        except Exception as e:
            logger.warning(f"OCR failed for {upload.filename}: {e}")

        # Persist Document record
        doc = Document(
            session_id=session_id,
            original_filename=upload.filename,
            file_path=file_path,
            file_type=ext.lstrip("."),
            file_size=len(file_bytes),
            raw_text=raw_text,
        )
        db.add(doc)
        db.commit()
        db.refresh(doc)

        results.append({
            "doc_id": str(doc.id),
            "filename": upload.filename,
            "preview_text": raw_text[:200] + ("…" if len(raw_text) > 200 else ""),
            "word_count": len(raw_text.split()),
        })

    return {"session_id": session_id, "uploaded": results}


@router.get("/history/{session_id}")
def get_chat_history(session_id: str, db: Session = Depends(get_db)):
    """Retrieve chat history for a session."""
    messages = (
        db.query(ChatMessage)
        .filter(ChatMessage.session_id == session_id)
        .order_by(ChatMessage.created_at.asc())
        .all()
    )
    return {
        "session_id": session_id,
        "messages": [
            {
                "role": m.role,
                "content": m.content,
                "created_at": m.created_at.isoformat() if m.created_at else None,
            }
            for m in messages
        ],
    }
