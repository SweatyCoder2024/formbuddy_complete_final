import logging
import os
from typing import Dict, Any, List

from app.services.ocr_service import extract_text_from_image, extract_key_value_pairs
from app.services.layout_detection_service import detect_form_fields, classify_field_type

logger = logging.getLogger(__name__)


def build_form_from_image(image_path: str, title: str = "Detected Form") -> Dict[str, Any]:
    """
    Full pipeline: image → OCR → layout detection → form schema.
    Returns a form schema dict with fields list.
    """
    logger.info(f"Building form from image: {image_path}")

    # Step 1: OCR extraction
    ocr_result = extract_text_from_image(image_path)
    full_text = ocr_result.get("full_text", "")
    text_blocks = ocr_result.get("text_blocks", [])

    # Step 2: Layout detection (find input regions)
    detected_regions = detect_form_fields(image_path)

    # Step 3: Extract key-value pairs from OCR text
    kv_pairs = extract_key_value_pairs(text_blocks)

    # Step 4: Build form schema from OCR text lines
    fields = _build_fields_from_text(full_text, text_blocks, detected_regions)

    schema = {
        "title": title,
        "fields": fields,
        "raw_text": full_text,
        "kv_pairs": kv_pairs,
        "source_engine": ocr_result.get("engine", "unknown"),
    }

    logger.info(f"Built form schema with {len(fields)} fields")
    return schema


def _build_fields_from_text(
    full_text: str,
    text_blocks: List[Dict],
    regions: List[Dict],
) -> List[Dict[str, Any]]:
    """Parse OCR text to produce form field definitions."""
    fields = []
    label_patterns = [
        "name", "full name", "first name", "last name", "surname",
        "date of birth", "dob", "age", "gender",
        "address", "city", "state", "pin", "pincode", "country",
        "phone", "mobile", "telephone", "email",
        "father", "mother", "guardian", "spouse",
        "nationality", "religion", "occupation",
        "id number", "aadhaar", "pan", "passport",
        "signature", "date",
    ]

    lines = full_text.split("\n")
    seen_labels = set()

    for line in lines:
        line = line.strip()
        if not line:
            continue

        # Detect label:value pattern
        if ":" in line:
            parts = line.split(":", 1)
            candidate_label = parts[0].strip()
            if candidate_label and len(candidate_label) < 40:
                label_key = candidate_label.lower()
                if label_key not in seen_labels:
                    seen_labels.add(label_key)
                    field_type = classify_field_type(candidate_label, {})
                    fields.append({
                        "label": candidate_label,
                        "name": candidate_label.lower().replace(" ", "_"),
                        "type": field_type,
                        "required": False,
                        "placeholder": f"Enter {candidate_label}",
                    })
        else:
            # Check if line matches a known label pattern
            line_lower = line.lower().rstrip("_-: ")
            for pattern in label_patterns:
                if pattern in line_lower and line_lower not in seen_labels:
                    seen_labels.add(line_lower)
                    field_type = classify_field_type(line, {})
                    label = line.rstrip("_-: ").strip()
                    if label:
                        fields.append({
                            "label": label,
                            "name": label.lower().replace(" ", "_"),
                            "type": field_type,
                            "required": False,
                            "placeholder": f"Enter {label}",
                        })
                    break

    # If no fields detected from text, generate from detected regions
    if not fields and regions:
        for i, region in enumerate(regions):
            fields.append({
                "label": f"Field {i + 1}",
                "name": f"field_{i + 1}",
                "type": "text",
                "required": False,
                "placeholder": f"Enter Field {i + 1}",
                "coordinates": region,
            })

    return fields
