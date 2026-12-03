#!/usr/bin/env python3
"""
Automated boundary, React/Tailwind v4, and GST invariant gate.
Usage: python scripts/check_repo.py --role <p1|p2|p3>
"""
import argparse
import re
import subprocess
import sys
from pathlib import Path

LANE_ALLOWLIST = {
    "p1": (
        "backend/gstfirm/__init__.py",
        "backend/gstfirm/contracts.py",
        "backend/gstfirm/pipeline.py",
        "backend/gstfirm/rules/",
        "backend/gstfirm/db/",
        "backend/gstfirm/api/",
        "backend/scripts/generate_dataset.py",
        "backend/scripts/smoke.py",
        "backend/data/sample_",
        "backend/data/ground_truth.json",
        "backend/data/supplier_history.json",
        "backend/tests/test_contracts.py",
        "backend/tests/test_rules.py",
        "backend/tests/test_db_api.py",
        "backend/tests/test_pipeline.py",
        "backend/tests/test_vendor_risk.py",
        "backend/tests/test_risk_sim.py",
        "contracts/",
        "README.md",
    ),
    "p2": (
        "backend/gstfirm/agents/",
        "backend/scripts/run_eval.py",
        "backend/data/evals/",
        "backend/tests/test_agents.py",
        "backend/tests/test_eval.py",
    ),
    "p3": (
        "frontend/",
        "docs/pitch/",
    ),
}

FROZEN_FILES = {
    "backend/gstfirm/contracts.py",
    "TEAMS/CONTRACTS.md",
    "AGENTS.md",
    "CLAUDE.md",
    "GEMINI.md",
    ".agents/rules/constraints.md",
    ".agents/rules/agent-rules.md",
    ".agents/references/MASTER_SPEC.md",
    "scripts/check_repo.py",
    "requirements.txt",
    ".gitignore",
}

BANNED_PY_IMPORTS = ("langchain", "crewai", "autogen", "langgraph", "streamlit")
FORBIDDEN_FRONTEND_FILES = ("frontend/tailwind.config.js", "frontend/tailwind.config.ts", "frontend/postcss.config.js")
SECRET_PATTERNS = (
    r"AIza[0-9A-Za-z\-_]{35}",
    r"sk-[A-Za-z0-9]{20,}",
    r"sk-ant-[A-Za-z0-9\-_]{20,}",
)
FORBIDDEN_FRONTEND_LLM_URLS = (
    "generativelanguage.googleapis.com",
    "api.openai.com",
    "api.anthropic.com",
)


def get_changed_files() -> list[str]:
    out = subprocess.check_output(["git", "status", "--porcelain"], text=True).splitlines()
    files = []
    for line in out:
        if not line.strip():
            continue
        path = line[3:].strip()
        if " -> " in path:
            path = path.split(" -> ")[-1]
        path = path.replace("\\", "/")
        if path.startswith(("frontend/node_modules/", "frontend/dist/")):
            continue
        files.append(path)
    return files


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--role", required=True, choices=["p1", "p2", "p3"])
    parser.add_argument("--allow-frozen", action="store_true", help="Human-approved contract updates only")
    args = parser.parse_args()

    errors: list[str] = []
    changed = get_changed_files()
    allowed = LANE_ALLOWLIST[args.role]

    for f in changed:
        if f in FROZEN_FILES:
            if not args.allow_frozen:
                errors.append(f"[FROZEN VIOLATION] '{f}' is locked. Raise a CROSS-LANE REQUEST first.")
                continue
            if args.role == "p1":
                continue
        if not any(f == a or f.startswith(a) for a in allowed):
            errors.append(f"[LANE VIOLATION] Role {args.role.upper()} cannot edit '{f}'. Allowed: {allowed}")
        if f in FORBIDDEN_FRONTEND_FILES:
            errors.append(f"[TAILWIND v4 VIOLATION] Remove legacy v3 config '{f}'. Use @tailwindcss/vite only.")

    for f in changed:
        p = Path(f)
        if not p.exists() or not p.is_file():
            continue
        text = p.read_text(encoding="utf-8", errors="ignore")

        for pat in SECRET_PATTERNS:
            if re.search(pat, text):
                errors.append(f"[SECRET LEAK] Possible API key found in '{f}'.")

        if p.suffix == ".py":
            for banned in BANNED_PY_IMPORTS:
                if re.search(rf"\b(import|from)\s+{banned}\b", text):
                    errors.append(f"[BANNED LIB] '{banned}' imported in '{f}'.")
            if f.startswith(("backend/gstfirm/rules/", "backend/gstfirm/db/")):
                for llm_pkg in ("google.genai", "openai", "anthropic"):
                    if llm_pkg in text:
                        errors.append(f"[DETERMINISM VIOLATION] LLM SDK '{llm_pkg}' forbidden inside '{f}'.")
            if re.search(r"_paise\s*:\s*float\b", text):
                errors.append(f"[MONEY TYPE VIOLATION] Float used for *_paise in '{f}'. Must be int.")

        if f.startswith("frontend/src/") and p.suffix in {".ts", ".tsx", ".css"}:
            for url in FORBIDDEN_FRONTEND_LLM_URLS:
                if url in text:
                    errors.append(f"[SECURITY VIOLATION] Direct LLM API URL '{url}' in '{f}'. Route via FastAPI.")
            if p.suffix == ".css" and "@tailwind base" in text:
                errors.append(f"[TAILWIND v4 VIOLATION] Replace '@tailwind base' with '@import \"tailwindcss\";' in '{f}'.")
            if p.suffix in {".js", ".jsx"}:
                errors.append(f"[TS VIOLATION] Use .ts/.tsx inside frontend/src/, not '{f}'.")

    if errors:
        print("CHECK FAILED — FIX BEFORE COMMITTING:")
        for e in errors:
            print("  -", e)
        return 1

    print(f"CHECK PASSED for role {args.role.upper()} ({len(changed)} changed files verified).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
