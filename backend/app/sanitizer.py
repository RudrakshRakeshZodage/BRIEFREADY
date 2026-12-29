"""Input sanitization, validation, and lightweight privacy hint detection."""

import re
from typing import List, Tuple


_CONTROL_CHAR_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_PHONE_RE = re.compile(r"(?<!\w)(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4})(?!\w)")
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
