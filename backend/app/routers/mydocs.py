import uuid
import os
import logging
from pathlib import Path
from typing import List

from fastapi import APIRouter, UploadFile, File, HTTPException, Form as FormParam

from app.services.ocr_service import extract_text_from_image
from app.utils.image_utils import compress_image, save_upload
from app.config import settings

router = APIRouter(prefix="/mydocs", tags=["mydocs"])
logger = logging.getLogger(__name__)

ALLOWED_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp", "application/pdf"}

# Auto-categorization keyword map
CATEGORY_KEYWORDS = {
    "aadhaar": ["aadhaar", "aadhar", "uid", "unique identification"],
    "pan": ["pan card", "permanent account", "income tax"],
    "passport": ["passport", "travel document"],
    "ration_card": ["ration", "ration card", "bpl", "apl"],
    "school_lc": ["school leaving", "leaving certificate", "lc", "transfer certificate", "tc"],
    "birth_certificate": ["birth certificate", "date of birth certificate", "janm"],
    "income_certificate": ["income certificate", "income", "talathi", "itr", "income tax return"],
    "caste_certificate": ["caste certificate", "caste", "obc", "sc", "st", "vjnt", "nt", "sbc"],
    "electricity_bill": ["electricity", "light bill", "mseb", "electric", "bijli"],
    "property_receipt": ["property tax", "property receipt", "house tax"],
    "rent_consent": ["rent", "consent", "maha e seva", "landlord"],
    "bonafide": ["bonafide", "college bonafide", "bona fide"],
    "college_id": ["college id", "i card", "identity card", "college card"],
    "affidavit": ["affidavit", "notarised", "notarized"],
    "genealogy": ["genealogy", "family tree", "form no 3", "form 3"],
    "photo": ["passport photo", "photograph", "photo", "picture"],
    "live_photo": ["live photo", "selfie"],
    "ews_certificate": ["ews", "economically weaker", "weak section"],
    "caste_proof_1967": ["1967", "pre-1967", "before 1967", "caste proof"],
}


def _categorize_from_ocr(raw_text: str, filename: str) -> str:
    """Guess document category from OCR text + filename."""
    combined = (raw_text + " " + filename).lower()
    best_cat = "other"
    best_score = 0
    for cat, keywords in CATEGORY_KEYWORDS.items():
        score = sum(1 for kw in keywords if kw in combined)
        if score > best_score:
            best_score = score
            best_cat = cat
    return best_cat if best_score > 0 else "other"


@router.post("/process-batch")
async def process_batch(
    form_type: str = FormParam(...),
    files: List[UploadFile] = File(...),
):
    """
    Upload multiple documents for a given form type.
    For each file: save → OCR → auto-categorize → compress → return summary.
    """
    if not files:
        raise HTTPException(status_code=400, detail="No files provided.")

    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    os.makedirs(settings.PROCESSED_DIR, exist_ok=True)

    results = []

    for upload in files:
        if upload.content_type not in ALLOWED_TYPES:
            results.append({
                "filename": upload.filename,
                "error": f"Unsupported type: {upload.content_type}",
            })
            continue

        # ── Save original ─────────────────────────────────────────────
        content = await upload.read()
        ext = Path(upload.filename).suffix.lower()
        unique_stem = str(uuid.uuid4())
        orig_name = f"{unique_stem}{ext}"
        orig_path = os.path.join(settings.UPLOAD_DIR, orig_name)
        with open(orig_path, "wb") as f:
            f.write(content)

        original_size = len(content)
        raw_text = ""
        category = "other"
        compressed_path = None
        compressed_size = None
        reduction_pct = None

        # ── OCR (images only) ─────────────────────────────────────────
        if upload.content_type != "application/pdf":
            try:
                ocr_result = extract_text_from_image(orig_path)
                raw_text = ocr_result.get("full_text", "")
            except Exception as e:
                logger.warning(f"OCR failed for {upload.filename}: {e}")

        # ── Auto-categorize ───────────────────────────────────────────
        category = _categorize_from_ocr(raw_text, upload.filename)

        # ── Compress (images only) ────────────────────────────────────
        if upload.content_type != "application/pdf":
            compressed_name = f"compressed_{unique_stem}.jpg"
            compressed_path_full = os.path.join(settings.PROCESSED_DIR, compressed_name)
            comp_result = compress_image(orig_path, quality=75, output_path=compressed_path_full)
            if comp_result.get("success"):
                compressed_path = f"/files/{compressed_name}"
                compressed_size = comp_result.get("compressed_size")
                reduction_pct = comp_result.get("reduction_percent")

        results.append({
            "filename": upload.filename,
            "category": category,
            "original_size": original_size,
            "compressed_size": compressed_size,
            "reduction_percent": reduction_pct,
            "compressed_url": compressed_path,
            "raw_text_preview": raw_text[:300] + ("…" if len(raw_text) > 300 else ""),
            "word_count": len(raw_text.split()) if raw_text else 0,
        })

    return {"form_type": form_type, "processed": results, "total": len(results)}
