import uuid
import os
import shutil
import logging
from typing import List, Optional
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form as FormParam, BackgroundTasks
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.form import Form, FormField, FormResponse
from app.services.form_builder_service import build_form_from_image
from app.services.autofill_service import autofill_form
from app.services.analytics_service import record_event
from app.config import settings

router = APIRouter(prefix="/forms", tags=["forms"])
logger = logging.getLogger(__name__)


class FormSubmitRequest(BaseModel):
    response_data: dict
    autofill_used: bool = False


class FormOut(BaseModel):
    id: str
    title: str
    status: str
    created_at: str
    form_type: Optional[str] = None
    original_filename: Optional[str] = None

    class Config:
        from_attributes = True


@router.post("/upload")
async def upload_form(
    file: UploadFile = File(...),
    title: Optional[str] = FormParam(default=None),
    db: Session = Depends(get_db),
):
    """Upload a form image or PDF and process it with OCR + field detection."""
    allowed_types = {"image/jpeg", "image/jpg", "image/png", "application/pdf"}
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail=f"Unsupported file type: {file.content_type}. Use JPG, PNG, or PDF.")

    # Save upload
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    ext = Path(file.filename).suffix
    unique_name = f"{uuid.uuid4()}{ext}"
    file_path = os.path.join(settings.UPLOAD_DIR, unique_name)

    with open(file_path, "wb") as f:
        f.write(await file.read())

    form_title = title or Path(file.filename).stem.replace("_", " ").title()

    # Handle PDF (convert first page to image)
    image_path = file_path
    if file.content_type == "application/pdf":
        from app.utils.pdf_utils import pdf_to_images
        os.makedirs(settings.PROCESSED_DIR, exist_ok=True)
        pages = pdf_to_images(file_path, settings.PROCESSED_DIR)
        if pages:
            image_path = pages[0]

    # Build form schema
    try:
        schema = build_form_from_image(image_path, title=form_title)
    except Exception as e:
        logger.error(f"Form building failed: {e}")
        schema = {"title": form_title, "fields": [], "raw_text": ""}

    # Save to DB
    form = Form(
        title=form_title,
        file_path=file_path,
        original_filename=file.filename,
        status="processed",
        schema=schema,
    )
    db.add(form)
    db.commit()
    db.refresh(form)

    # Save fields
    for i, field_def in enumerate(schema.get("fields", [])):
        field = FormField(
            form_id=form.id,
            field_name=field_def.get("name", f"field_{i}"),
            field_type=field_def.get("type", "text"),
            field_label=field_def.get("label", f"Field {i+1}"),
            placeholder=field_def.get("placeholder", ""),
            order_index=i,
        )
        db.add(field)

    db.commit()
    record_event(db, "form_uploaded", {"form_id": str(form.id), "filename": file.filename})

    return {
        "id": str(form.id),
        "title": form.title,
        "status": form.status,
        "schema": schema,
        "message": "Form processed successfully",
    }


@router.get("")
def list_forms(db: Session = Depends(get_db)):
    """List all forms."""
    forms = db.query(Form).order_by(Form.created_at.desc()).limit(50).all()
    return [
        {
            "id": str(f.id),
            "title": f.title,
            "status": f.status,
            "original_filename": f.original_filename,
            "form_type": f.form_type,
            "created_at": f.created_at.isoformat() if f.created_at else None,
        }
        for f in forms
    ]


@router.get("/{form_id}")
def get_form(form_id: str, db: Session = Depends(get_db)):
    """Get a specific form with its schema and fields."""
    form = db.query(Form).filter(Form.id == form_id).first()
    if not form:
        raise HTTPException(status_code=404, detail="Form not found")

    fields = db.query(FormField).filter(FormField.form_id == form.id).order_by(FormField.order_index).all()

    return {
        "id": str(form.id),
        "title": form.title,
        "status": form.status,
        "schema": form.schema,
        "original_filename": form.original_filename,
        "created_at": form.created_at.isoformat() if form.created_at else None,
        "fields": [
            {
                "id": str(f.id),
                "name": f.field_name,
                "type": f.field_type,
                "label": f.field_label,
                "placeholder": f.placeholder,
                "required": f.required == "true",
                "order": f.order_index,
            }
            for f in fields
        ],
    }


@router.post("/{form_id}/autofill")
def autofill_form_endpoint(
    form_id: str,
    profile_data: dict,
    db: Session = Depends(get_db),
):
    """Autofill a form using provided profile data."""
    form = db.query(Form).filter(Form.id == form_id).first()
    if not form:
        raise HTTPException(status_code=404, detail="Form not found")

    fields = db.query(FormField).filter(FormField.form_id == form.id).all()
    field_defs = [
        {"name": f.field_name, "label": f.field_label, "type": f.field_type}
        for f in fields
    ]

    # Fallback: if no FormField rows exist, read from the form's schema JSON
    if not field_defs and form.schema and isinstance(form.schema, dict):
        field_defs = [
            {"name": f.get("name", ""), "label": f.get("label", ""), "type": f.get("type", "text")}
            for f in form.schema.get("fields", [])
        ]

    filled = autofill_form(field_defs, profile_data)
    return {"filled_fields": filled, "total_filled": len(filled)}


@router.post("/{form_id}/submit")
def submit_form(form_id: str, request: FormSubmitRequest, db: Session = Depends(get_db)):
    """Submit a filled form."""
    form = db.query(Form).filter(Form.id == form_id).first()
    if not form:
        raise HTTPException(status_code=404, detail="Form not found")

    response = FormResponse(
        form_id=form.id,
        response_data=request.response_data,
        autofill_used=str(request.autofill_used).lower(),
    )
    db.add(response)
    form.status = "filled"
    db.commit()

    record_event(db, "form_submitted", {"form_id": form_id})
    return {"message": "Form submitted successfully", "response_id": str(response.id)}


@router.post("/upload-multiple")
async def upload_multiple_forms(
    files: List[UploadFile] = File(...),
    db: Session = Depends(get_db),
):
    """Upload multiple form images/PDFs and process each with OCR + field detection."""
    if not files:
        raise HTTPException(status_code=400, detail="No files provided.")

    allowed_types = {"image/jpeg", "image/jpg", "image/png", "application/pdf"}
    results = []

    for file in files:
        if file.content_type not in allowed_types:
            results.append({
                "filename": file.filename,
                "error": f"Unsupported file type: {file.content_type}",
            })
            continue

        # Save upload
        os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
        ext = Path(file.filename).suffix
        unique_name = f"{uuid.uuid4()}{ext}"
        file_path = os.path.join(settings.UPLOAD_DIR, unique_name)

        content = await file.read()
        with open(file_path, "wb") as f:
            f.write(content)

        form_title = Path(file.filename).stem.replace("_", " ").title()

        # Handle PDF
        image_path = file_path
        if file.content_type == "application/pdf":
            from app.utils.pdf_utils import pdf_to_images
            os.makedirs(settings.PROCESSED_DIR, exist_ok=True)
            pages = pdf_to_images(file_path, settings.PROCESSED_DIR)
            if pages:
                image_path = pages[0]

        # Build form schema
        try:
            schema = build_form_from_image(image_path, title=form_title)
        except Exception as e:
            logger.error(f"Form building failed for {file.filename}: {e}")
            schema = {"title": form_title, "fields": [], "raw_text": ""}

        # Save to DB
        form = Form(
            title=form_title,
            file_path=file_path,
            original_filename=file.filename,
            status="processed",
            schema=schema,
        )
        db.add(form)
        db.commit()
        db.refresh(form)

        for i, field_def in enumerate(schema.get("fields", [])):
            field = FormField(
                form_id=form.id,
                field_name=field_def.get("name", f"field_{i}"),
                field_type=field_def.get("type", "text"),
                field_label=field_def.get("label", f"Field {i+1}"),
                placeholder=field_def.get("placeholder", ""),
                order_index=i,
            )
            db.add(field)

        db.commit()
        record_event(db, "form_uploaded", {"form_id": str(form.id), "filename": file.filename})

        results.append({
            "id": str(form.id),
            "title": form.title,
            "status": form.status,
            "original_filename": file.filename,
            "schema": schema,
        })

    return {"uploaded": results, "total": len(results)}


@router.delete("/{form_id}")
def delete_form(form_id: str, db: Session = Depends(get_db)):
    """Delete a form."""
    form = db.query(Form).filter(Form.id == form_id).first()
    if not form:
        raise HTTPException(status_code=404, detail="Form not found")
    db.delete(form)
    db.commit()
    return {"message": "Form deleted"}
