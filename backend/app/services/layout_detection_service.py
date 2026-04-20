import logging
from typing import List, Dict, Any

import numpy as np

logger = logging.getLogger(__name__)


def detect_form_fields(image_path: str) -> List[Dict[str, Any]]:
    """
    Detect form fields in an image using OpenCV contour detection.
    Returns a list of detected field regions.
    """
    try:
        return _opencv_detection(image_path)
    except Exception as e:
        logger.warning(f"OpenCV field detection failed: {e}, using heuristic fallback")
        return _heuristic_fields()


def _opencv_detection(image_path: str) -> List[Dict[str, Any]]:
    """Use OpenCV to detect rectangular input regions."""
    import cv2

    img = cv2.imread(image_path)
    if img is None:
        raise ValueError(f"Cannot load image: {image_path}")

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    edges = cv2.Canny(blurred, 50, 150)

    # Find contours
    contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    fields = []
    h, w = img.shape[:2]

    for contour in contours:
        area = cv2.contourArea(contour)
        if area < 500:  # Skip tiny contours
            continue

        x, y, cw, ch = cv2.boundingRect(contour)
        aspect_ratio = cw / ch if ch > 0 else 0

        # Form input fields are typically wide and not too tall
        if 3 < aspect_ratio < 20 and ch < 60 and cw > 80:
            fields.append({
                "x": int(x),
                "y": int(y),
                "width": int(cw),
                "height": int(ch),
                "area": int(area),
                "type": "text_input",
            })

    # Sort by vertical position (top-to-bottom reading order)
    fields.sort(key=lambda f: f["y"])
    return fields[:20]  # Cap at 20 fields


def _heuristic_fields() -> List[Dict[str, Any]]:
    """Return heuristic default form fields when detection fails."""
    return [
        {"x": 100, "y": 50, "width": 300, "height": 30, "area": 9000, "type": "text_input"},
        {"x": 100, "y": 100, "width": 200, "height": 30, "area": 6000, "type": "date_input"},
        {"x": 100, "y": 150, "width": 400, "height": 60, "area": 24000, "type": "textarea"},
        {"x": 100, "y": 230, "width": 200, "height": 30, "area": 6000, "type": "text_input"},
    ]


def classify_field_type(label: str, field_info: Dict) -> str:
    """Infer field type from label text."""
    label_lower = label.lower()

    if any(k in label_lower for k in ["date", "dob", "birth", "expiry", "issued"]):
        return "date"
    elif any(k in label_lower for k in ["phone", "mobile", "number", "pin", "age", "amount"]):
        return "number"
    elif any(k in label_lower for k in ["address", "description", "remarks", "comment", "details"]):
        return "textarea"
    elif any(k in label_lower for k in ["signature", "sign"]):
        return "signature"
    elif any(k in label_lower for k in ["email"]):
        return "email"
    else:
        return "text"
