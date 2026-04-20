import uuid
import os
import logging
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, UploadFile, File, HTTPException, Form as FormParam
from fastapi.responses import FileResponse
from pydantic import BaseModel

from app.services.ocr_service import extract_text_from_image
from app.utils.image_utils import resize_image, compress_image, save_upload, get_image_info
from app.utils.pdf_utils import pdf_to_images
from app.config import settings

router = APIRouter(prefix="/tools", tags=["tools"])
logger = logging.getLogger(__name__)

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}


@router.post("/ocr")
async def ocr_extract(file: UploadFile = File(...)):
    """Extract text from an uploaded image using OCR."""
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=400, detail="Only image files supported for OCR (JPG, PNG, WebP).")

    content = await file.read()
    file_path = save_upload(content, file.filename, settings.UPLOAD_DIR)

    try:
        result = extract_text_from_image(file_path)
        return {
            "success": True,
            "full_text": result.get("full_text", ""),
            "text_blocks": result.get("text_blocks", []),
            "engine": result.get("engine", "unknown"),
            "languages": result.get("languages", ["en"]),
            "word_count": result.get("word_count", 0),
        }
    except Exception as e:
        logger.error(f"OCR failed: {e}")
        raise HTTPException(status_code=500, detail=f"OCR processing failed: {str(e)}")


@router.post("/resize")
async def resize_image_endpoint(
    file: UploadFile = File(...),
    width: int = FormParam(default=200),
    height: int = FormParam(default=200),
):
    """Resize an image to target dimensions."""
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=400, detail="Only image files supported.")

    if width <= 0 or height <= 0 or width > 10000 or height > 10000:
        raise HTTPException(status_code=400, detail="Invalid dimensions. Width and height must be 1–10000.")

    content = await file.read()
    input_path = save_upload(content, file.filename, settings.UPLOAD_DIR)

    os.makedirs(settings.PROCESSED_DIR, exist_ok=True)
    out_name = f"resized_{uuid.uuid4()}.jpg"
    output_path = os.path.join(settings.PROCESSED_DIR, out_name)

    success = resize_image(input_path, width, height, output_path)
    if not success:
        raise HTTPException(status_code=500, detail="Image resize failed.")

    return FileResponse(
        output_path,
        media_type="image/jpeg",
        filename=f"resized_{width}x{height}_{file.filename}",
    )


@router.post("/compress")
async def compress_image_endpoint(
    file: UploadFile = File(...),
    quality: int = FormParam(default=70),
):
    """Compress an image to reduce file size."""
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=400, detail="Only image files supported.")

    if quality < 1 or quality > 100:
        raise HTTPException(status_code=400, detail="Quality must be between 1 and 100.")

    content = await file.read()
    input_path = save_upload(content, file.filename, settings.UPLOAD_DIR)

    os.makedirs(settings.PROCESSED_DIR, exist_ok=True)
    out_name = f"compressed_{uuid.uuid4()}.jpg"
    output_path = os.path.join(settings.PROCESSED_DIR, out_name)

    result = compress_image(input_path, quality, output_path)
    if not result.get("success"):
        raise HTTPException(status_code=500, detail="Image compression failed.")

    return FileResponse(
        output_path,
        media_type="image/jpeg",
        filename=f"compressed_{file.filename}",
        headers={
            "X-Original-Size": str(result.get("original_size", 0)),
            "X-Compressed-Size": str(result.get("compressed_size", 0)),
            "X-Reduction-Percent": str(result.get("reduction_percent", 0)),
        },
    )


@router.post("/pdf-to-image")
async def pdf_to_image_endpoint(file: UploadFile = File(...)):
    """Convert a PDF file to images (one per page)."""
    if file.content_type not in {"application/pdf", "application/x-pdf"}:
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")

    content = await file.read()
    input_path = save_upload(content, file.filename, settings.UPLOAD_DIR)

    os.makedirs(settings.PROCESSED_DIR, exist_ok=True)
    image_paths = pdf_to_images(input_path, settings.PROCESSED_DIR)

    if not image_paths:
        raise HTTPException(status_code=500, detail="PDF conversion failed. Ensure poppler-utils is installed.")

    base_url = "/files"
    image_urls = [
        f"{base_url}/{os.path.basename(p)}" for p in image_paths
    ]

    return {
        "success": True,
        "page_count": len(image_paths),
        "pages": image_urls,
        "message": f"Converted {len(image_paths)} page(s) successfully",
    }


@router.get("/image-info")
async def image_info(file: UploadFile = File(...)):
    """Get metadata about an image file."""
    content = await file.read()
    input_path = save_upload(content, file.filename, settings.UPLOAD_DIR)
    info = get_image_info(input_path)
    return {"filename": file.filename, "info": info}
