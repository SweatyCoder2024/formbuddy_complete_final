import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, JSON, Integer, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.database import Base


class Form(Base):
    __tablename__ = "forms"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    file_path = Column(Text, nullable=True)
    original_filename = Column(String, nullable=True)
    form_type = Column(String, nullable=True)  # e.g. "passport", "aadhaar", "custom"
    status = Column(String, default="pending")  # pending, processed, filled
    schema = Column(JSON, nullable=True)  # form field schema JSON
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    fields = relationship("FormField", back_populates="form", cascade="all, delete-orphan")
    responses = relationship("FormResponse", back_populates="form", cascade="all, delete-orphan")


class FormField(Base):
    __tablename__ = "form_fields"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    form_id = Column(UUID(as_uuid=True), ForeignKey("forms.id"), nullable=False)
    field_name = Column(String, nullable=False)
    field_type = Column(String, nullable=False, default="text")  # text, date, number, textarea, signature
    field_label = Column(String, nullable=True)
    placeholder = Column(String, nullable=True)
    required = Column(String, default="false")
    order_index = Column(Integer, default=0)
    coordinates = Column(JSON, nullable=True)  # {x, y, width, height} from OCR

    form = relationship("Form", back_populates="fields")


class FormResponse(Base):
    __tablename__ = "form_responses"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    form_id = Column(UUID(as_uuid=True), ForeignKey("forms.id"), nullable=False)
    response_data = Column(JSON, nullable=False, default=dict)
    autofill_used = Column(String, default="false")
    created_at = Column(DateTime, default=datetime.utcnow)

    form = relationship("Form", back_populates="responses")
