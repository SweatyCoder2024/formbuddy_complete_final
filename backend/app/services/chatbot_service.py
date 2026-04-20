import re
import logging
from typing import Dict, Any, List, Tuple, Optional

logger = logging.getLogger(__name__)

# Knowledge base: list of (keywords, answer) tuples
FAQ_KB: List[Tuple[List[str], str]] = [
    (
        ["passport", "documents", "required", "apply"],
        "For a passport application you typically need:\n• Proof of address (utility bill, Aadhaar, voter ID)\n• Proof of identity (Aadhaar, PAN, voter ID, driving licence)\n• Proof of date of birth (birth certificate, school leaving certificate)\n• Recent passport-size photographs\n• Completed application form (Form-1)\n• Any existing passport (for renewal)",
    ),
    (
        ["aadhaar", "documents", "required"],
        "To apply for an Aadhaar card you need:\n• Proof of identity (PAN, voter ID, driving licence)\n• Proof of address (bank statement, utility bill)\n• Proof of date of birth (birth certificate)\n• One recent passport-size photograph",
    ),
    (
        ["pan", "card", "documents"],
        "For a PAN card application you need:\n• Proof of identity\n• Proof of address\n• Proof of date of birth\n• Completed Form 49A\n• Two recent passport-size photographs",
    ),
    (
        ["domicile", "certificate", "field", "write"],
        "In the domicile certificate form, fill:\n• Your full legal name (as in school/birth records)\n• Father's / Guardian's full name\n• Permanent residential address\n• Duration of stay in the state/district\n• Purpose of the certificate",
    ),
    (
        ["form", "fill", "how"],
        "To fill a form with FormBuddy:\n1. Upload your scanned form or PDF on the Dashboard\n2. FormBuddy will detect fields automatically\n3. Upload an identity document (Aadhaar, PAN) to autofill fields\n4. Review and edit any fields as needed\n5. Download or submit the completed form",
    ),
    (
        ["ocr", "extract", "text"],
        "The OCR tool extracts text from images and PDFs:\n1. Go to Document Tools → OCR Extraction\n2. Upload your image/PDF\n3. View the extracted text instantly\n4. Copy or download the result",
    ),
    (
        ["resize", "image", "photo"],
        "To resize an image with FormBuddy:\n1. Go to Document Tools → Image Resizer\n2. Upload your image\n3. Enter the target width and height (e.g., 200×200 for a passport photo)\n4. Download the resized image",
    ),
    (
        ["compress", "reduce", "file size"],
        "To compress an image:\n1. Go to Document Tools → Image Compressor\n2. Upload your image\n3. Choose a quality level (1–100; lower = smaller file)\n4. Download the compressed image",
    ),
    (
        ["pdf", "convert", "image"],
        "To convert a PDF to images:\n1. Go to Document Tools → PDF to Image\n2. Upload your PDF\n3. Each page will be converted to a JPG image\n4. Download individual pages",
    ),
    (
        ["autofill", "automatic", "fill"],
        "FormBuddy autofill works like this:\n1. Upload a scanned identity document (Aadhaar, PAN, driving licence)\n2. FormBuddy extracts your personal data via OCR\n3. When you open a form, detected fields are auto-filled with your data\n4. You can always edit any field before submitting",
    ),
    (
        ["error", "not working", "problem", "issue"],
        "If something isn't working:\n• Ensure the image is clear and well-lit\n• Use JPG or PNG for best OCR accuracy\n• For PDFs, ensure the document is not password-protected\n• Check the backend is running at http://localhost:8001\n• See the README for troubleshooting tips",
    ),
    (
        ["hello", "hi", "hey", "help"],
        "👋 Hello! I'm FormBuddy Assistant.\nI can help you with:\n• Answering questions about your uploaded documents\n• Understanding what documents you need for various forms\n• Guiding you on how to fill specific form fields\n• Explaining how to use FormBuddy's tools (OCR, resize, compress, PDF conversion)\n\nTip: Upload documents using the 📎 button and I'll answer questions about them!",
    ),
]


def _score_keywords(words: set, keywords: List[str], text: str) -> int:
    """Score a set of user words against a keyword list + raw text."""
    kw_set = set(keywords)
    overlap = len(words & kw_set)
    for kw in keywords:
        if kw in text:
            overlap += 2
    return overlap


def _extract_relevant_sentences(document_context: str, message: str, top_n: int = 5) -> List[str]:
    """
    Split document context into sentences and return the top_n most relevant
    ones based on keyword overlap with the user message.
    """
    message_lower = message.lower()
    user_words = set(re.findall(r"\w+", message_lower))

    # Split into sentences (simple heuristic)
    sentences = re.split(r"(?<=[.!?\n])\s+", document_context.strip())
    sentences = [s.strip() for s in sentences if len(s.strip()) > 10]

    scored = []
    for sent in sentences:
        sent_words = set(re.findall(r"\w+", sent.lower()))
        score = len(user_words & sent_words)
        if score > 0:
            scored.append((score, sent))

    scored.sort(key=lambda x: x[0], reverse=True)
    return [s for _, s in scored[:top_n]]


def get_chatbot_response(
    message: str,
    session_history: List[Dict] = None,
    document_context: str = "",
) -> str:
    """
    Generate a chatbot response.

    Priority:
    1. If document_context is provided, search it for relevant sentences.
    2. Fall back to FAQ keyword matching.
    3. Generic fallback.
    """
    if not message or not message.strip():
        return "Please ask me a question about forms or documents!"

    message_lower = message.lower()
    words = set(re.findall(r"\w+", message_lower))

    # ── Stage 1: document-context retrieval ──────────────────────────────────
    if document_context and document_context.strip():
        relevant = _extract_relevant_sentences(document_context, message, top_n=5)
        if relevant:
            joined = "\n".join(f"• {s}" for s in relevant)
            return (
                "📄 Based on your uploaded document(s):\n\n"
                + joined
                + "\n\n_If you need more details, try asking a more specific question._"
            )
        # Context exists but nothing matched – tell the user
        return (
            "I looked through your uploaded document(s) but couldn't find information "
            "directly related to your question.\n\n"
            "Try rephrasing, or ask about FormBuddy's features instead!"
        )

    # ── Stage 2: FAQ matching ─────────────────────────────────────────────────
    best_score = 0
    best_answer = None

    for keywords, answer in FAQ_KB:
        score = _score_keywords(words, keywords, message_lower)
        if score > best_score:
            best_score = score
            best_answer = answer

    if best_answer and best_score > 0:
        return best_answer

    # ── Stage 3: Generic fallback ─────────────────────────────────────────────
    return (
        "I'm not sure I have a specific answer for that. "
        "Try asking about:\n"
        "• Documents required for a specific form (e.g., passport, Aadhaar, PAN)\n"
        "• How to use FormBuddy tools (OCR, resize, compress, PDF to image)\n"
        "• How autofill works\n"
        "• How to fill specific form fields\n\n"
        "💡 You can also upload a document using the 📎 button and ask questions about it!"
    )
