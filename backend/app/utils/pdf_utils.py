import os
import logging
from typing import List, Optional

logger = logging.getLogger(__name__)


def pdf_to_images(pdf_path: str, output_dir: str, dpi: int = 200) -> List[str]:
    """Convert PDF pages to images and return list of image paths."""
    os.makedirs(output_dir, exist_ok=True)
    image_paths = []

    try:
        from pdf2image import convert_from_path
        pages = convert_from_path(pdf_path, dpi=dpi)
        base_name = os.path.splitext(os.path.basename(pdf_path))[0]

        for i, page in enumerate(pages):
            img_filename = f"{base_name}_page_{i + 1}.jpg"
            img_path = os.path.join(output_dir, img_filename)
            page.save(img_path, "JPEG", quality=95)
            image_paths.append(img_path)

        return image_paths
    except ImportError:
        logger.warning("pdf2image not available, trying fallback")
        return _pdf_fallback(pdf_path, output_dir)
    except Exception as e:
        logger.error(f"PDF to image conversion failed: {e}")
        return []


def _pdf_fallback(pdf_path: str, output_dir: str) -> List[str]:
    """Fallback: try using PIL for basic PDF handling."""
    try:
        from PIL import Image
        img = Image.open(pdf_path)
        base_name = os.path.splitext(os.path.basename(pdf_path))[0]
        image_paths = []
        for i in range(getattr(img, 'n_frames', 1)):
            try:
                img.seek(i)
            except EOFError:
                break
            img_path = os.path.join(output_dir, f"{base_name}_page_{i + 1}.jpg")
            img.convert("RGB").save(img_path, "JPEG")
            image_paths.append(img_path)
        return image_paths
    except Exception as e:
        logger.error(f"PDF fallback failed: {e}")
        return []


def get_pdf_page_count(pdf_path: str) -> int:
    """Get the number of pages in a PDF."""
    try:
        from pdf2image import pdfinfo_from_path
        info = pdfinfo_from_path(pdf_path)
        return info.get("Pages", 0)
    except Exception:
        return 0
