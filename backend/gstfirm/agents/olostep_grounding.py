"""Olostep CBIC Section 17(5) statutory grounding helper for Agent 1 (Diagnoser)."""
from __future__ import annotations

import json
import os
import urllib.error
import urllib.request

OLOSTEP_ANSWERS_URL = "https://api.olostep.com/v1/answers"

_OFFLINE_CITATIONS: tuple[tuple[tuple[str, ...], str], ...] = (
    (
        ("diwali", "dinner", "lunch", "catering", "food", "restaurant", "banquet"),
        "CGST Act Sec 17(5)(b)(i): ITC blocked on food and beverages, outdoor catering, and restaurant services.",
    ),
    (
        ("personal car", "car repair", "vehicle"),
        "CGST Act Sec 17(5)(a)/(ab): ITC blocked on motor vehicles (<=13 seats) and their repair/maintenance.",
    ),
    (
        ("club membership", "gym", "personal travel"),
        "CGST Act Sec 17(5)(b)(ii)-(iii): ITC blocked on membership of a club, health/fitness centre, and travel benefits.",
    ),
)
_DEFAULT_OFFLINE_CITATION = (
    "CGST Act Sec 17(5): Blocked credit check applied per CBIC statutory provisions."
)


def _offline_citation(line_description: str) -> str:
    lowered = (line_description or "").lower()
    for keywords, citation in _OFFLINE_CITATIONS:
        if any(kw in lowered for kw in keywords):
            return citation
    return _DEFAULT_OFFLINE_CITATION


def ground_section_17_5_citation(hsn_sac_code: str, line_description: str) -> str:
    """Return a concise CBIC Section 17(5) statutory citation for blocked-ITC grey areas.

    In offline mode (MOCK_LLM=true) or when OLOSTEP_API_KEY is unset, returns a
    deterministic statutory citation with zero network calls. Otherwise queries
    Olostep Answers API (POST /v1/answers) and falls back cleanly on NOT_FOUND or errors.
    """
    mock_mode = os.getenv("MOCK_LLM", "true").strip().lower() in ("1", "true", "yes")
    api_key = os.getenv("OLOSTEP_API_KEY", "").strip()
    if mock_mode or not api_key:
        return _offline_citation(line_description)

    task = (
        f"Cite the exact CBIC CGST Act Section 17(5) clause applicable to HSN/SAC "
        f"'{hsn_sac_code}' and expense description '{line_description}' in one concise sentence."
    )
    payload = json.dumps({"task": task}).encode("utf-8")
    req = urllib.request.Request(
        OLOSTEP_ANSWERS_URL,
        data=payload,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        result = body.get("result") or {}
        answer = (result.get("answer") or body.get("answer") or "").strip()
        if not answer or answer.upper() == "NOT_FOUND":
            return _offline_citation(line_description)
        return f"Olostep CBIC Grounding: {answer}"
    except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, ValueError, OSError):
        return _offline_citation(line_description)
