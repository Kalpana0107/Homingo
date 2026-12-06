"""Structured-output multi-provider LLM client with 2-retry Pydantic self-repair and explicit mock opt-in."""
from __future__ import annotations

import json
import os
import time
from dataclasses import dataclass
from typing import Any, Callable, TypeVar

from dotenv import dotenv_values, load_dotenv
from pydantic import BaseModel, ValidationError

load_dotenv(override=False)

T = TypeVar("T", bound=BaseModel)

# Approximate pricing in USD per 1M tokens (used for live INR cost telemetry at ₹85/USD)
_MODEL_USD_PER_1M: dict[str, tuple[float, float]] = {
    "gemini-3.5-flash": (0.15, 0.60),
    "gemini-3.1-flash-lite": (0.075, 0.30),
    "gemini-3.5-flash-lite": (0.075, 0.30),
    "gemini-3.8-flash": (0.20, 0.80),
    "gemini-2.5-flash": (0.15, 0.60),
    "gemini-2.5-flash-lite": (0.075, 0.30),
    "gemini-2.5-pro": (1.25, 5.00),
    "gpt-4o-mini": (0.15, 0.60),
    "gpt-4.1-mini": (0.40, 1.60),
    "claude-3-5-haiku-latest": (0.80, 4.00),
    "claude-haiku-4-5": (0.80, 4.00),
}
_USD_TO_INR = 85.0


@dataclass
class CallMeta:
    prompt_tokens: int = 0
    completion_tokens: int = 0
    cost_paise: int = 0
    estimated_cost_inr: float = 0.0
    latency_ms: int = 0
    retries_used: int = 0
    calls_count: int = 0
    model_id: str = "mock"
    error: str | None = None


def has_live_llm_keys() -> bool:
    """Return True if at least one LLM provider API key is configured in environment."""
    return any(
        bool(os.getenv(k, "").strip())
        for k in (
            "GEMINI_API_KEY",
            "OPENAI_API_KEY",
            "ANTHROPIC_API_KEY",
            "OPENROUTER_API_KEY",
            "GROQ_API_KEY",
        )
    )


def _is_mock_mode(force_mock: bool | None = None) -> bool:
    """Default to LIVE_LLM whenever API keys exist; MOCK_LLM/use_mock is explicit opt-in."""
    load_dotenv(override=False)
    if force_mock is not None:
        return force_mock
    env_flag = os.getenv("MOCK_LLM", "").strip().lower()
    if env_flag in {"1", "true", "yes"}:
        return True
    if not has_live_llm_keys():
        return True
    return False


def get_agent_models(force_mock: bool | None = None) -> tuple[str, str]:
    """Return (agent1_model, agent2_model) across two distinct model tiers or providers."""
    if _is_mock_mode(force_mock):
        return ("mock-diagnoser", "mock-auditor")

    dotenv_map = dotenv_values(".env") if os.path.exists(".env") else {}

    def _has_project_key(name: str) -> bool:
        if dotenv_map:
            return bool((dotenv_map.get(name) or "").strip())
        return bool(os.getenv(name, "").strip())

    a1 = os.getenv("AGENT1_MODEL", "").strip()
    a2 = os.getenv("AGENT2_MODEL", "").strip()

    if not a1:
        if _has_project_key("GEMINI_API_KEY") or os.getenv("GEMINI_API_KEY", "").strip():
            a1 = os.getenv("GEMINI_MODEL", "gemini-3.5-flash").strip() or "gemini-3.5-flash"
        elif _has_project_key("OPENAI_API_KEY"):
            a1 = "gpt-4o-mini"
        elif _has_project_key("ANTHROPIC_API_KEY"):
            a1 = "claude-3-5-haiku-latest"
        elif _has_project_key("OPENROUTER_API_KEY"):
            a1 = "openrouter/google/gemini-2.5-flash"
        else:
            a1 = "groq/llama-3.3-70b-versatile"

    if not a2:
        if _has_project_key("ANTHROPIC_API_KEY") and not a1.startswith("claude-"):
            a2 = "claude-3-5-haiku-latest"
        elif _has_project_key("OPENAI_API_KEY") and not a1.startswith("gpt-"):
            a2 = "gpt-4o-mini"
        elif _has_project_key("OPENROUTER_API_KEY"):
            a2 = "openrouter/meta-llama/llama-3.3-70b-instruct"
        elif _has_project_key("GROQ_API_KEY"):
            a2 = "groq/llama-3.3-70b-versatile"
        elif os.getenv("GEMINI_API_KEY", "").strip():
            a2 = "gemini-3.1-flash-lite" if a1 != "gemini-3.1-flash-lite" else "gemini-3.5-flash"
        else:
            a2 = a1

    return a1, a2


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


def _estimate_cost(prompt_tokens: int, completion_tokens: int, model_id: str) -> tuple[int, float]:
    """Return (cost_paise: int, estimated_cost_inr: float) from token counts and model rates."""
    in_tok = max(0, prompt_tokens)
    out_tok = max(0, completion_tokens)
    if in_tok + out_tok == 0:
        return 0, 0.0
    normalized = model_id.split("/")[-1].strip().lower()
    in_rate, out_rate = _MODEL_USD_PER_1M.get(normalized, (0.15, 0.60))
    usd = (in_tok * in_rate + out_tok * out_rate) / 1_000_000.0
    inr = round(usd * _USD_TO_INR, 6)
    paise = max(1, round(inr * 100))
    return paise, inr


def _estimate_cost_paise(prompt_tokens: int, completion_tokens: int, model_id: str = "gemini-3.5-flash") -> int:
    paise, _ = _estimate_cost(prompt_tokens, completion_tokens, model_id)
    return paise


def _detect_provider(model_id: str) -> str:
    lowered = model_id.strip().lower()
    if lowered.startswith("claude-"):
        return "anthropic"
    if lowered.startswith("openrouter/"):
        return "openrouter"
    if lowered.startswith("groq/"):
        return "groq"
    if lowered.startswith(("gpt-", "o1-", "o3-", "o4-")):
        return "openai"
    return "gemini"


def _extract_json_block(text: str) -> str:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if len(lines) >= 2:
            lines = lines[1:]
        if lines and lines[-1].strip().startswith("```"):
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()
    return cleaned


def _run_openai_compatible_with_retries(
    schema_cls: type[T],
    system_prompt: str,
    build_contents: Callable[[str | None], str],
    model_id: str,
    provider: str,
    max_retries: int,
    custom_validator: Callable[[T], None] | None,
    start: float,
) -> tuple[T | None, CallMeta]:
    import httpx

    if provider == "openai":
        api_key = os.getenv("OPENAI_API_KEY", "").strip()
        url = "https://api.openai.com/v1/chat/completions"
        actual_model = model_id
        missing_msg = "OPENAI_API_KEY not set"
    elif provider == "openrouter":
        api_key = os.getenv("OPENROUTER_API_KEY", "").strip()
        url = "https://openrouter.ai/api/v1/chat/completions"
        actual_model = model_id.removeprefix("openrouter/")
        missing_msg = "OPENROUTER_API_KEY not set"
    else:
        api_key = os.getenv("GROQ_API_KEY", "").strip()
        url = "https://api.groq.com/openai/v1/chat/completions"
        actual_model = model_id.removeprefix("groq/")
        missing_msg = "GROQ_API_KEY not set"

    if not api_key:
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        return None, CallMeta(latency_ms=elapsed_ms, model_id=model_id, error=missing_msg)

    schema_hint = json.dumps(schema_cls.model_json_schema(), ensure_ascii=False)
    full_system = (
        f"{system_prompt}\n\n"
        f"Respond ONLY with valid JSON conforming strictly to this JSON Schema:\n{schema_hint}"
    )

    last_error: str | None = None
    total_prompt = 0
    total_comp = 0
    calls_count = 0
    retries_used = 0

    for attempt in range(max_retries + 1):
        if last_error is not None:
            retries_used = attempt
        user_text = build_contents(last_error)
        try:
            calls_count += 1
            resp = httpx.post(
                url,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": actual_model,
                    "temperature": 0.0,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": full_system},
                        {"role": "user", "content": user_text},
                    ],
                },
                timeout=30.0,
            )
            resp.raise_for_status()
            data = resp.json()
            usage = data.get("usage") or {}
            total_prompt += int(usage.get("prompt_tokens", 0) or 0)
            total_comp += int(usage.get("completion_tokens", 0) or 0)

            raw_text = data["choices"][0]["message"]["content"]
            parsed = json.loads(_extract_json_block(raw_text))
            validated = schema_cls.model_validate(parsed)
            if custom_validator is not None:
                custom_validator(validated)

            elapsed_ms = int((time.perf_counter() - start) * 1000)
            cost_paise, cost_inr = _estimate_cost(total_prompt, total_comp, model_id)
            return validated, CallMeta(
                prompt_tokens=total_prompt,
                completion_tokens=total_comp,
                cost_paise=cost_paise,
                estimated_cost_inr=cost_inr,
                latency_ms=elapsed_ms,
                retries_used=retries_used,
                calls_count=calls_count,
                model_id=model_id,
                error=None,
            )
        except Exception as exc:
            last_error = str(exc)

    elapsed_ms = int((time.perf_counter() - start) * 1000)
    cost_paise, cost_inr = _estimate_cost(total_prompt, total_comp, model_id)
    return None, CallMeta(
        prompt_tokens=total_prompt,
        completion_tokens=total_comp,
        cost_paise=cost_paise,
        estimated_cost_inr=cost_inr,
        latency_ms=elapsed_ms,
        retries_used=max_retries,
        calls_count=calls_count,
        model_id=model_id,
        error=last_error,
    )


def _run_anthropic_with_retries(
    schema_cls: type[T],
    system_prompt: str,
    build_contents: Callable[[str | None], str],
    model_id: str,
    max_retries: int,
    custom_validator: Callable[[T], None] | None,
    start: float,
) -> tuple[T | None, CallMeta]:
    import httpx

    api_key = os.getenv("ANTHROPIC_API_KEY", "").strip()
    if not api_key:
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        return None, CallMeta(latency_ms=elapsed_ms, model_id=model_id, error="ANTHROPIC_API_KEY not set")

    schema_hint = json.dumps(schema_cls.model_json_schema(), ensure_ascii=False)
    full_system = (
        f"{system_prompt}\n\n"
        f"Respond ONLY with valid JSON conforming strictly to this JSON Schema:\n{schema_hint}"
    )

    last_error: str | None = None
    total_prompt = 0
    total_comp = 0
    calls_count = 0
    retries_used = 0

    for attempt in range(max_retries + 1):
        if last_error is not None:
            retries_used = attempt
        user_text = build_contents(last_error)
        try:
            calls_count += 1
            resp = httpx.post(
                "https://api.anthropic.com/v1/messages",
                headers={
                    "x-api-key": api_key,
                    "anthropic-version": "2023-06-01",
                    "content-type": "application/json",
                },
                json={
                    "model": model_id,
                    "max_tokens": 1024,
                    "temperature": 0.0,
                    "system": full_system,
                    "messages": [{"role": "user", "content": user_text}],
                },
                timeout=30.0,
            )
            resp.raise_for_status()
            data = resp.json()
            usage = data.get("usage") or {}
            total_prompt += int(usage.get("input_tokens", 0) or 0)
            total_comp += int(usage.get("output_tokens", 0) or 0)

            raw_text = "".join(
                block.get("text", "")
                for block in (data.get("content") or [])
                if block.get("type") == "text"
            )
            parsed = json.loads(_extract_json_block(raw_text))
            validated = schema_cls.model_validate(parsed)
            if custom_validator is not None:
                custom_validator(validated)

            elapsed_ms = int((time.perf_counter() - start) * 1000)
            cost_paise, cost_inr = _estimate_cost(total_prompt, total_comp, model_id)
            return validated, CallMeta(
                prompt_tokens=total_prompt,
                completion_tokens=total_comp,
                cost_paise=cost_paise,
                estimated_cost_inr=cost_inr,
                latency_ms=elapsed_ms,
                retries_used=retries_used,
                calls_count=calls_count,
                model_id=model_id,
                error=None,
            )
        except Exception as exc:
            last_error = str(exc)

    elapsed_ms = int((time.perf_counter() - start) * 1000)
    cost_paise, cost_inr = _estimate_cost(total_prompt, total_comp, model_id)
    return None, CallMeta(
        prompt_tokens=total_prompt,
        completion_tokens=total_comp,
        cost_paise=cost_paise,
        estimated_cost_inr=cost_inr,
        latency_ms=elapsed_ms,
        retries_used=max_retries,
        calls_count=calls_count,
        model_id=model_id,
        error=last_error,
    )


def _run_gemini_with_retries(
    schema_cls: type[T],
    system_prompt: str,
    build_contents: Callable[[str | None], Any],
    max_retries: int,
    custom_validator: Callable[[T], None] | None,
    start: float,
    model_name: str | None = None,
) -> tuple[T | None, CallMeta]:
    """Shared Gemini structured-output invocation with 2-retry ValidationError repair."""
    resolved_model = (model_name or os.getenv("GEMINI_MODEL", "gemini-3.5-flash")).strip()
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        return None, CallMeta(latency_ms=elapsed_ms, model_id=resolved_model, error="GEMINI_API_KEY not set")

    try:
        from google import genai
        from google.genai import types
    except Exception as exc:
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        return None, CallMeta(latency_ms=elapsed_ms, model_id=resolved_model, error=f"google-genai import failed: {exc}")

    client = genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(timeout=25_000),
    )
    safe_schema = _gemini_safe_schema(schema_cls)

    last_error: str | None = None
    total_prompt_tokens = 0
    total_completion_tokens = 0
    retries_used = 0
    calls_count = 0

    for attempt in range(max_retries + 1):
        if last_error is not None:
            retries_used = attempt
        contents = build_contents(last_error)

        try:
            calls_count += 1
            response = client.models.generate_content(
                model=resolved_model,
                contents=contents,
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
            parsed_json = json.loads(_extract_json_block(raw_text))
            validated = schema_cls.model_validate(parsed_json)
            if custom_validator is not None:
                custom_validator(validated)

            elapsed_ms = int((time.perf_counter() - start) * 1000)
            cost_paise, cost_inr = _estimate_cost(total_prompt_tokens, total_completion_tokens, resolved_model)
            return validated, CallMeta(
                prompt_tokens=total_prompt_tokens,
                completion_tokens=total_completion_tokens,
                cost_paise=cost_paise,
                estimated_cost_inr=cost_inr,
                latency_ms=elapsed_ms,
                retries_used=retries_used,
                calls_count=calls_count,
                model_id=resolved_model,
                error=None,
            )
        except (ValidationError, json.JSONDecodeError, ValueError, Exception) as exc:
            last_error = str(exc)
            if "503" in last_error or "429" in last_error:
                time.sleep(0.8)

    elapsed_ms = int((time.perf_counter() - start) * 1000)
    cost_paise, cost_inr = _estimate_cost(total_prompt_tokens, total_completion_tokens, resolved_model)
    return None, CallMeta(
        prompt_tokens=total_prompt_tokens,
        completion_tokens=total_completion_tokens,
        cost_paise=cost_paise,
        estimated_cost_inr=cost_inr,
        latency_ms=elapsed_ms,
        retries_used=max_retries,
        calls_count=calls_count,
        model_id=resolved_model,
        error=last_error,
    )


def call_structured(
    schema_cls: type[T],
    system_prompt: str,
    user_payload: dict[str, Any],
    mock_handler: Callable[[dict[str, Any]], T],
    max_retries: int = 2,
    custom_validator: Callable[[T], None] | None = None,
    model_name: str | None = None,
    force_mock: bool | None = None,
) -> tuple[T | None, CallMeta]:
    """Call live LLM across configured provider (or explicit mock fallback) with 3-layer repair."""
    start = time.perf_counter()
    load_dotenv(override=False)

    if _is_mock_mode(force_mock):
        try:
            result = mock_handler(user_payload)
            validated = schema_cls.model_validate(result.model_dump())
            if custom_validator is not None:
                custom_validator(validated)
            elapsed_ms = int((time.perf_counter() - start) * 1000)
            return validated, CallMeta(
                prompt_tokens=0,
                completion_tokens=0,
                cost_paise=0,
                estimated_cost_inr=0.0,
                latency_ms=elapsed_ms,
                retries_used=0,
                calls_count=0,
                model_id="offline-mock",
                error=None,
            )
        except Exception as exc:
            elapsed_ms = int((time.perf_counter() - start) * 1000)
            return None, CallMeta(latency_ms=elapsed_ms, model_id="offline-mock", error=f"Mock error: {exc}")

    default_a1, _ = get_agent_models(force_mock=False)
    resolved_model = (model_name or default_a1).strip()
    base_prompt = json.dumps(user_payload, ensure_ascii=False)

    def _build_text_contents(last_error: str | None) -> str:
        if last_error is None:
            return base_prompt
        return (
            f"{base_prompt}\n\n"
            f"PREVIOUS_OUTPUT_FAILED_VALIDATION:\n{last_error}\n"
            "Fix the JSON to strictly match the required schema."
        )

    provider = _detect_provider(resolved_model)
    if provider == "anthropic":
        return _run_anthropic_with_retries(
            schema_cls=schema_cls,
            system_prompt=system_prompt,
            build_contents=_build_text_contents,
            model_id=resolved_model,
            max_retries=max_retries,
            custom_validator=custom_validator,
            start=start,
        )
    if provider in {"openai", "openrouter", "groq"}:
        return _run_openai_compatible_with_retries(
            schema_cls=schema_cls,
            system_prompt=system_prompt,
            build_contents=_build_text_contents,
            model_id=resolved_model,
            provider=provider,
            max_retries=max_retries,
            custom_validator=custom_validator,
            start=start,
        )

    return _run_gemini_with_retries(
        schema_cls=schema_cls,
        system_prompt=system_prompt,
        build_contents=_build_text_contents,
        max_retries=max_retries,
        custom_validator=custom_validator,
        start=start,
        model_name=resolved_model,
    )


def call_structured_with_image(
    schema_cls: type[T],
    system_prompt: str,
    text_prompt: str,
    image_bytes: bytes,
    mime_type: str,
    mock_handler: Callable[[dict[str, Any]], T],
    max_retries: int = 2,
    custom_validator: Callable[[T], None] | None = None,
    model_name: str | None = None,
    force_mock: bool | None = None,
) -> tuple[T | None, CallMeta]:
    """Call multimodal Gemini Vision (or explicit mock) with flat structured output and 2-retry repair."""
    start = time.perf_counter()
    load_dotenv(override=False)

    if _is_mock_mode(force_mock):
        try:
            mock_payload = {
                "mime_type": mime_type,
                "size": len(image_bytes),
                "is_blurry": b"blurry" in image_bytes.lower(),
            }
            result = mock_handler(mock_payload)
            validated = schema_cls.model_validate(result.model_dump())
            if custom_validator is not None:
                custom_validator(validated)
            elapsed_ms = int((time.perf_counter() - start) * 1000)
            return validated, CallMeta(
                prompt_tokens=0,
                completion_tokens=0,
                cost_paise=0,
                estimated_cost_inr=0.0,
                latency_ms=elapsed_ms,
                retries_used=0,
                calls_count=0,
                model_id="offline-mock",
                error=None,
            )
        except Exception as exc:
            elapsed_ms = int((time.perf_counter() - start) * 1000)
            return None, CallMeta(latency_ms=elapsed_ms, model_id="offline-mock", error=f"Mock error: {exc}")

    from google.genai import types

    def _build_image_contents(last_error: str | None) -> list[Any]:
        prompt_text = text_prompt
        if last_error is not None:
            prompt_text = (
                f"{text_prompt}\n\n"
                f"PREVIOUS_OUTPUT_FAILED_VALIDATION:\n{last_error}\n"
                "Fix the JSON to strictly match the required schema."
            )
        return [
            types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
            prompt_text,
        ]

    default_a1, _ = get_agent_models(force_mock=False)
    vision_model = model_name or (default_a1 if _detect_provider(default_a1) == "gemini" else "gemini-3.5-flash")
    return _run_gemini_with_retries(
        schema_cls=schema_cls,
        system_prompt=system_prompt,
        build_contents=_build_image_contents,
        max_retries=max_retries,
        custom_validator=custom_validator,
        start=start,
        model_name=vision_model,
    )
