"""Structured-output LLM client with 2-retry Pydantic self-repair and MOCK_LLM=true mode."""
from __future__ import annotations

import json
import os
import time
from dataclasses import dataclass
from typing import Any, Callable, TypeVar

from pydantic import BaseModel, ValidationError

T = TypeVar("T", bound=BaseModel)


@dataclass
class CallMeta:
    prompt_tokens: int = 0
    completion_tokens: int = 0
    cost_paise: int = 0
    latency_ms: int = 0
    retries_used: int = 0
    error: str | None = None


def _is_mock_mode() -> bool:
    return os.getenv("MOCK_LLM", "true").strip().lower() == "true"


def _strip_additional_properties(node: Any) -> Any:
    if isinstance(node, dict):
        return {
            k: _strip_additional_properties(v)
            for k, v in node.items()
            if k != "additionalProperties"
        }
    if isinstance(node, list):
        return [_strip_additional_properties(item) for item in node]
    return node


def _gemini_safe_schema(schema_cls: type[BaseModel]) -> dict[str, Any]:
    """Strip Pydantic extra='forbid' additionalProperties so Gemini response_schema accepts it."""
    return _strip_additional_properties(schema_cls.model_json_schema())


def _estimate_cost_paise(prompt_tokens: int, completion_tokens: int) -> int:
    # Conservative integer-paise estimate (~₹0.0001 per token)
    total_tokens = max(0, prompt_tokens + completion_tokens)
    return max(1, (total_tokens * 1) // 100) if total_tokens > 0 else 0


def call_structured(
    schema_cls: type[T],
    system_prompt: str,
    user_payload: dict[str, Any],
    mock_handler: Callable[[dict[str, Any]], T],
    max_retries: int = 2,
    custom_validator: Callable[[T], None] | None = None,
) -> tuple[T | None, CallMeta]:
    """Call LLM (or deterministic mock) with 3-layer validation and up to max_retries repairs."""
    start = time.perf_counter()

    try:
        from dotenv import load_dotenv
        load_dotenv(override=False)
    except ImportError:
        pass

    if _is_mock_mode():
        try:
            result = mock_handler(user_payload)
            validated = schema_cls.model_validate(result.model_dump())
            if custom_validator is not None:
                custom_validator(validated)
            elapsed_ms = int((time.perf_counter() - start) * 1000)
            return validated, CallMeta(
                prompt_tokens=250,
                completion_tokens=120,
                cost_paise=0,
                latency_ms=elapsed_ms,
                retries_used=0,
                error=None,
            )
        except Exception as exc:
            elapsed_ms = int((time.perf_counter() - start) * 1000)
            return None, CallMeta(latency_ms=elapsed_ms, error=f"Mock error: {exc}")

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        return None, CallMeta(latency_ms=elapsed_ms, error="GEMINI_API_KEY not set")

    try:
        from google import genai
        from google.genai import types
    except Exception as exc:
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        return None, CallMeta(latency_ms=elapsed_ms, error=f"google-genai import failed: {exc}")

    client = genai.Client(api_key=api_key)
    model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    safe_schema = _gemini_safe_schema(schema_cls)

    last_error: str | None = None
    total_prompt_tokens = 0
    total_completion_tokens = 0
    retries_used = 0

    base_prompt = json.dumps(user_payload, ensure_ascii=False)
    for attempt in range(max_retries + 1):
        prompt_text = base_prompt
        if last_error is not None:
            retries_used = attempt
            prompt_text = (
                f"{base_prompt}\n\n"
                f"PREVIOUS_OUTPUT_FAILED_VALIDATION:\n{last_error}\n"
                "Fix the JSON to strictly match the required schema."
            )

        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt_text,
                config=types.GenerateContentConfig(
                    system_instruction=system_prompt,
                    response_mime_type="application/json",
                    response_schema=safe_schema,
                    temperature=0.0,
                ),
            )
            usage = getattr(response, "usage_metadata", None)
            if usage is not None:
                total_prompt_tokens += int(getattr(usage, "prompt_token_count", 0) or 0)
                total_completion_tokens += int(getattr(usage, "candidates_token_count", 0) or 0)

            raw_text = getattr(response, "text", None) or ""
            parsed_json = json.loads(raw_text)
            validated = schema_cls.model_validate(parsed_json)
            if custom_validator is not None:
                custom_validator(validated)

            elapsed_ms = int((time.perf_counter() - start) * 1000)
            return validated, CallMeta(
                prompt_tokens=total_prompt_tokens,
                completion_tokens=total_completion_tokens,
                cost_paise=_estimate_cost_paise(total_prompt_tokens, total_completion_tokens),
                latency_ms=elapsed_ms,
                retries_used=retries_used,
                error=None,
            )
        except (ValidationError, json.JSONDecodeError, ValueError, Exception) as exc:
            last_error = str(exc)

    elapsed_ms = int((time.perf_counter() - start) * 1000)
    return None, CallMeta(
        prompt_tokens=total_prompt_tokens,
        completion_tokens=total_completion_tokens,
        cost_paise=_estimate_cost_paise(total_prompt_tokens, total_completion_tokens),
        latency_ms=elapsed_ms,
        retries_used=max_retries,
        error=last_error,
    )

