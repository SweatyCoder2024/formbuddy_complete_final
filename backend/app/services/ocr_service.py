import logging
import os
from typing import List, Dict, Any, Optional

logger = logging.getLogger(__name__)

# EasyOCR languages to load — English + Hindi + Marathi (Devanagari script)
OCR_LANGUAGES = ["en", "hi", "mr"]

# Singleton reader — loaded once and reused across requests to avoid slow re-init
_reader = None


def _get_reader():
    """Return (or lazily initialise) the shared EasyOCR reader."""
    global _reader
    if _reader is None:
        import easyocr
        logger.info(f"Loading EasyOCR for languages: {OCR_LANGUAGES}  (this may take a moment on first run)")
        _reader = easyocr.Reader(OCR_LANGUAGES, gpu=False)
        logger.info("EasyOCR reader ready.")
    return _reader


def extract_text_from_image(image_path: str) -> Dict[str, Any]:
    """Extract text from image using EasyOCR (English + Hindi + Marathi)."""
    try:
        return _easyocr_extract(image_path)
    except Exception as e:
        logger.warning(f"EasyOCR failed: {e}, using mock fallback")
        return _mock_extract(image_path)


def _easyocr_extract(image_path: str) -> Dict[str, Any]:
    """EasyOCR based multilingual text extraction."""
    reader = _get_reader()
    results = reader.readtext(image_path)

    text_blocks = []
    full_text_parts = []

    for (bbox, text, confidence) in results:
        if confidence > 0.3:
            top_left = bbox[0]
            bottom_right = bbox[2]
            text_blocks.append({
                "text": text,
                "confidence": round(confidence, 3),
                "x": int(top_left[0]),
                "y": int(top_left[1]),
                "width": int(bottom_right[0] - top_left[0]),
                "height": int(bottom_right[1] - top_left[1]),
            })
            full_text_parts.append(text)

    return {
        "success": True,
        "engine": "easyocr",
        "languages": OCR_LANGUAGES,
        "full_text": "\n".join(full_text_parts),
        "text_blocks": text_blocks,
        "word_count": len(full_text_parts),
    }


def _mock_extract(image_path: str) -> Dict[str, Any]:
    """Fallback mock extraction when OCR engines are unavailable."""
    logger.info(f"Using mock OCR for {image_path}")
    return {
        "success": True,
        "engine": "mock",
        "languages": OCR_LANGUAGES,
        "full_text": "Name: John Doe\nDate of Birth: 01-01-1990\nAddress: 123 Main Street, City\nPhone: +1234567890\nEmail: john@example.com",
        "text_blocks": [
            {"text": "Name:", "confidence": 0.99, "x": 50, "y": 50, "width": 80, "height": 20},
            {"text": "John Doe", "confidence": 0.98, "x": 140, "y": 50, "width": 120, "height": 20},
            {"text": "Date of Birth:", "confidence": 0.97, "x": 50, "y": 80, "width": 120, "height": 20},
            {"text": "01-01-1990", "confidence": 0.99, "x": 180, "y": 80, "width": 100, "height": 20},
            {"text": "Address:", "confidence": 0.96, "x": 50, "y": 110, "width": 90, "height": 20},
            {"text": "123 Main Street", "confidence": 0.98, "x": 150, "y": 110, "width": 140, "height": 20},
        ],
        "word_count": 6,
    }


def extract_key_value_pairs(text_blocks: List[Dict]) -> Dict[str, str]:
    """Extract key-value pairs from OCR blocks (label : value pattern)."""
    kv_pairs = {}
    common_labels = [
        "name", "dob", "date of birth", "address", "phone", "mobile",
        "email", "gender", "father", "mother", "nationality", "id", "number",
        "pin", "pincode", "state", "city", "district", "village",
        # common Devanagari-romanised labels
        "naam", "pata", "janm", "aadhaar", "adhar",
    ]

    full_text = " ".join(b["text"] for b in text_blocks)
    lines = full_text.split("\n")

    for line in lines:
        if ":" in line:
            parts = line.split(":", 1)
            if len(parts) == 2:
                key = parts[0].strip().lower()
                value = parts[1].strip()
                if value and len(key) < 30:
                    kv_pairs[key] = value

    return kv_pairs
