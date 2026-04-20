import logging
from typing import Dict, Any, List, Optional
from difflib import SequenceMatcher

logger = logging.getLogger(__name__)


def autofill_form(form_fields: List[Dict], profile_data: Dict[str, str]) -> Dict[str, str]:
    """
    Automatically fill form fields using profile / extracted document data.
    Returns a dict of {field_name: value}.
    """
    filled = {}

    # Normalize profile keys: lowercase, strip, and create underscore/space variants
    normalized_profile: Dict[str, str] = {}
    for k, v in profile_data.items():
        cleaned = k.lower().strip()
        normalized_profile[cleaned] = v
        # also store underscore and no-space variants
        normalized_profile[cleaned.replace(" ", "_")] = v
        normalized_profile[cleaned.replace("_", " ")] = v
        normalized_profile[cleaned.replace(" ", "")] = v

    for field in form_fields:
        field_name = field.get("name", "").lower().strip()
        field_label = field.get("label", "").lower().strip()

        value = (
            _match_field(field_name, normalized_profile)
            or _match_field(field_label, normalized_profile)
        )

        if value:
            filled[field.get("name", field_label)] = value

    return filled


def _match_field(field_key: str, profile: Dict[str, str]) -> Optional[str]:
    """Try to match a field key to profile data using aliases, substring, and fuzzy matching."""
    if not field_key:
        return None

    # Normalised variants of field_key
    fk = field_key.strip().lower()
    fk_under = fk.replace(" ", "_")
    fk_nospace = fk.replace(" ", "").replace("_", "")
    fk_space = fk.replace("_", " ")

    # 1. Direct match (all variants)
    for variant in [fk, fk_under, fk_nospace, fk_space]:
        if variant in profile:
            return profile[variant]

    # 2. Comprehensive alias mapping (covers OCR-generated names and common variants)
    aliases: Dict[str, List[str]] = {
        # Name fields
        "name": ["full name", "fullname", "applicant name", "applicantname", "your name",
                  "student name", "candidate name", "person name", "naam"],
        "full_name": ["name", "fullname", "full name", "applicant name", "full_name"],
        "first_name": ["firstname", "first name", "given name", "givenname"],
        "last_name": ["lastname", "last name", "surname", "family name"],
        "applicant_name": ["name", "full name", "fullname", "applicant", "naam"],
        # Date of birth
        "dob": ["date of birth", "birth date", "date_of_birth", "dateofbirth", "birthdate",
                "birth_date", "janm_tithi", "janm tithi"],
        "date_of_birth": ["dob", "birth date", "date of birth", "birthdate", "birth_date"],
        "birthdate": ["dob", "date of birth", "date_of_birth", "birth date"],
        "age": ["years", "current age", "age in years"],
        # Address
        "address": ["residential address", "home address", "permanent address",
                    "current address", "full address", "pata", "addr", "residence"],
        "permanent_address": ["address", "residential address", "home address", "pata"],
        "current_address": ["address", "residential address", "present address", "pata"],
        "residence": ["address", "residential address", "pata", "home address"],
        # Location
        "city": ["town", "district", "taluka", "gram", "village", "nagar"],
        "district": ["city", "taluka", "jilha", "zilla"],
        "state": ["province", "rajya", "pradesh"],
        "pincode": ["pin", "zip", "postal code", "zip code", "pin code"],
        "pin": ["pincode", "zip", "postal code"],
        "country": ["nation", "desh"],
        # Contact
        "phone": ["mobile", "mobile number", "telephone", "contact", "phone number",
                  "cell", "phone no", "mob", "contact number", "mobile_number"],
        "mobile": ["phone", "telephone", "contact number", "phone number", "mob no",
                   "mobile_number", "mobile number"],
        "phone_number": ["phone", "mobile", "telephone", "contact", "mobile number"],
        "telephone": ["phone", "mobile", "contact"],
        "contact": ["phone", "mobile", "telephone", "contact number"],
        "email": ["email address", "e-mail", "mail", "email id", "email_address"],
        "email_address": ["email", "e-mail", "mail id"],
        # Family
        "father": ["father name", "father's name", "fathers name", "father_name",
                   "father_s_name", "pita ka naam", "pita naam", "f/name"],
        "father_name": ["father", "father's name", "fathers name", "pita"],
        "father_s_name": ["father", "father's name", "father name", "pita"],
        "mother": ["mother name", "mother's name", "mothers name", "mother_name",
                   "mata ka naam", "mata naam"],
        "mother_name": ["mother", "mother's name", "mothers name", "mata"],
        "guardian": ["guardian name", "guardian's name"],
        "spouse": ["spouse name", "husband", "wife", "husband name", "wife name"],
        # Identity
        "gender": ["sex", "ling"],
        "nationality": ["citizenship", "rashtriyata"],
        "religion": ["faith", "dharma"],
        "caste": ["category", "jati", "varg"],
        "occupation": ["profession", "employment", "job", "work", "vyavsay"],
        "income": ["annual income", "salary", "earnings", "monthly income", "yearly income",
                   "family income", "annual_income"],
        "annual_income": ["income", "salary", "earnings", "yearly income"],
        "aadhaar": ["aadhar", "uid", "aadhaar number", "aadhar number", "aadhaar_number"],
        "aadhar": ["aadhaar", "uid", "aadhar number", "aadhaar number"],
        "pan": ["pan number", "pan card", "pan no", "permanent account number"],
        "passport": ["passport number", "passport no"],
        # Dates / misc
        "date": ["today", "current date", "application date"],
        "signature": ["sign", "thumb", "thumb impression"],
    }

    # Check if field_key (or its variants) match any alias group
    for canonical, alias_list in aliases.items():
        all_variants = [canonical, canonical.replace("_", " "), canonical.replace(" ", "_")] + alias_list
        field_variants = [fk, fk_under, fk_nospace, fk_space]

        if any(fv == av for fv in field_variants for av in all_variants):
            # Field is in this alias group — search all aliases in profile
            for av in all_variants:
                for pv_variant in [av, av.replace(" ", "_"), av.replace("_", " "), av.replace(" ", "")]:
                    if pv_variant in profile:
                        return profile[pv_variant]

    # 3. Substring containment: if field_key is contained in a profile key or vice versa
    for pk, pv in profile.items():
        pk_clean = pk.replace("_", " ").replace("-", " ")
        fk_clean = fk.replace("_", " ").replace("-", " ")
        if len(fk_clean) > 2 and len(pk_clean) > 2:
            if fk_clean in pk_clean or pk_clean in fk_clean:
                return pv

    # 4. Fuzzy match as last resort (lowered threshold to 0.6)
    best_match = None
    best_score = 0.0
    for profile_key, value in profile.items():
        for variant in [fk, fk_under, fk_space]:
            score = SequenceMatcher(None, variant, profile_key).ratio()
            if score > best_score and score >= 0.6:
                best_score = score
                best_match = value

    return best_match


def merge_autofill_results(
    autofilled: Dict[str, str],
    user_edits: Dict[str, str],
) -> Dict[str, str]:
    """Merge autofilled values with user manual edits (user edits take priority)."""
    merged = {**autofilled}
    merged.update(user_edits)
    return merged
