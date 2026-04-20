import os
import uuid
import logging
from pathlib import Path
from typing import Optional

import numpy as np
from PIL import Image

logger = logging.getLogger(__name__)


def preprocess_image(image_path: str) -> Optional[np.ndarray]:
    """Load and preprocess image for OCR."""
    try:
        import cv2
        img = cv2.imread(image_path)
        if img is None:
            return None
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        denoised = cv2.fastNlMeansDenoising(gray, h=10)
        _, thresh = cv2.threshold(denoised, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        return thresh
    except Exception as e:
        logger.error(f"Image preprocessing failed: {e}")
        return None


def resize_image(image_path: str, width: int, height: int, output_path: str) -> bool:
    """Resize image to target dimensions."""
    try:
        img = Image.open(image_path)
        resized = img.resize((width, height), Image.LANCZOS)
        resized.save(output_path, quality=95)
        return True
    except Exception as e:
        logger.error(f"Image resize failed: {e}")
        return False


def compress_image(image_path: str, quality: int, output_path: str) -> dict:
    """Compress image and return size info."""
    try:
        img = Image.open(image_path)
        # Convert RGBA to RGB if needed
        if img.mode in ("RGBA", "P"):
            img = img.convert("RGB")
        img.save(output_path, "JPEG", quality=quality, optimize=True)
        original_size = os.path.getsize(image_path)
        compressed_size = os.path.getsize(output_path)
        return {
            "success": True,
            "original_size": original_size,
            "compressed_size": compressed_size,
            "reduction_percent": round((1 - compressed_size / original_size) * 100, 2),
        }
    except Exception as e:
        logger.error(f"Image compression failed: {e}")
        return {"success": False, "error": str(e)}


def get_image_info(image_path: str) -> dict:
    """Get image metadata."""
    try:
        img = Image.open(image_path)
        return {
            "width": img.width,
            "height": img.height,
            "mode": img.mode,
            "format": img.format,
            "size_bytes": os.path.getsize(image_path),
        }
    except Exception as e:
        return {"error": str(e)}


def save_upload(file_content: bytes, filename: str, upload_dir: str) -> str:
    """Save uploaded file and return path."""
    os.makedirs(upload_dir, exist_ok=True)
    ext = Path(filename).suffix
    unique_name = f"{uuid.uuid4()}{ext}"
    file_path = os.path.join(upload_dir, unique_name)
    with open(file_path, "wb") as f:
        f.write(file_content)
    return file_path
