"""Input sanitization, validation, privacy hint detection, and reversible PII redaction."""

import re
from typing import Dict, List, Tuple

from app.models import PIIRedactionSummary


_CONTROL_CHAR_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_PHONE_RE = re.compile(
    r"(?<!\w)(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4})(?!\w)"
)
_TOKEN_RE = re.compile(r"\b(?:sk-|gsk_|ghp_|xox[baprs]-|AKIA)[A-Za-z0-9_-]{8,}\b")


class InputValidationError(ValueError):
    """Raised when user input violates bounds or contains no meaningful content."""

    def __init__(self, message: str, status_code: int = 422) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def sanitize_client_request(
    raw_text: str,
    *,
    min_chars: int = 10,
    max_chars: int = 15000,
) -> Tuple[str, List[str]]:
    """
    Normalize line endings, strip dangerous control characters, validate bounds,
    and surface non-identifying privacy hints without storing or logging raw secrets.
    """
    if raw_text is None:
        raise InputValidationError("Client request text is required.")

    normalized = raw_text.replace("\r\n", "\n").replace("\r", "\n")
    cleaned = _CONTROL_CHAR_RE.sub("", normalized).strip()

    if not cleaned:
        raise InputValidationError(
            "Please paste a client project request before running analysis."
        )

    if len(cleaned) < min_chars:
        raise InputValidationError(
            f"Client request is too short ({len(cleaned)} characters). "
            f"Please enter at least {min_chars} characters so requirements can be evaluated."
        )

    if len(cleaned) > max_chars:
        raise InputValidationError(
            f"Client request exceeds the {max_chars:,}-character safety limit "
            f"(received {len(cleaned):,} characters). Please trim or split the message.",
            status_code=413,
        )

    pii_hints: List[str] = []
    if _EMAIL_RE.search(cleaned):
        pii_hints.append("Email address detected in input")
    if _PHONE_RE.search(cleaned):
        pii_hints.append("Phone number detected in input")
    if _TOKEN_RE.search(cleaned):
        pii_hints.append("Possible API key or access token detected in input")

    return cleaned, pii_hints


def redact_pii_for_ai(text: str) -> Tuple[str, Dict[str, str], PIIRedactionSummary]:
    """
    Mask sensitive tokens, email addresses, and phone numbers before sending text to Groq.
    Secrets remain masked; contact PII (email/phone) can be restored locally for verbatim quote matching.
    """
    restore_map: Dict[str, str] = {}
    masked_types: List[str] = []
    total_masked = 0

    def _replace_with_counter(pattern: re.Pattern[str], label: str, src: str, reversible: bool) -> str:
        nonlocal total_masked
        counter = 0
        seen_local: Dict[str, str] = {}

        def _sub(match: re.Match[str]) -> str:
            nonlocal counter, total_masked
            raw_val = match.group(0)
            if raw_val in seen_local:
                return seen_local[raw_val]
            counter += 1
            total_masked += 1
            placeholder = f"[{label}_{counter}]"
            seen_local[raw_val] = placeholder
            if reversible:
                restore_map[placeholder] = raw_val
            if label not in masked_types:
                masked_types.append(label)
            return placeholder

        return pattern.sub(_sub, src)

    # Mask secrets first (irreversible for safety), then emails, then phones
    masked = _replace_with_counter(_TOKEN_RE, "SECRET", text, reversible=False)
    masked = _replace_with_counter(_EMAIL_RE, "EMAIL", masked, reversible=True)
    masked = _replace_with_counter(_PHONE_RE, "PHONE", masked, reversible=True)

    summary = PIIRedactionSummary(
        redacted_before_ai=True,
        items_masked=total_masked,
        masked_types=masked_types,
    )
    return masked, restore_map, summary


def restore_pii_in_text(text: str, restore_map: Dict[str, str]) -> str:
    """Restore reversible contact placeholders inside AI outputs for local quote verification."""
    if not text or not restore_map:
        return text
    restored = text
    for placeholder, original in restore_map.items():
        restored = restored.replace(placeholder, original)
    return restored
