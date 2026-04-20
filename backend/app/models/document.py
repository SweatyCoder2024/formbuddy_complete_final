import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, JSON, Text, Integer
from sqlalchemy.dialects.postgresql import UUID
from app.database import Base


class Document(Base):
    __tablename__ = "documents"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    session_id = Column(String, nullable=True, index=True)  # chat session that uploaded this doc
    original_filename = Column(String, nullable=False)
    file_path = Column(Text, nullable=False)
    file_type = Column(String, nullable=True)  # jpg, png, pdf
    file_size = Column(Integer, nullable=True)
    document_type = Column(String, nullable=True)  # aadhaar, pan, passport, etc.
    extracted_data = Column(JSON, nullable=True)  # OCR extracted key-value data
    raw_text = Column(Text, nullable=True)  # Full OCR text
    created_at = Column(DateTime, default=datetime.utcnow)


class AnalyticsEvent(Base):
    __tablename__ = "analytics_events"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    event_type = Column(String, nullable=False)  # form_uploaded, form_filled, ocr_run, etc.
    event_data = Column(JSON, nullable=True)
    user_id = Column(UUID(as_uuid=True), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    session_id = Column(String, nullable=False, index=True)
    role = Column(String, nullable=False)  # user / assistant
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
