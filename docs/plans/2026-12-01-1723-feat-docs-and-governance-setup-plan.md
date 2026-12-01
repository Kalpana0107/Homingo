---
title: "Homingo Track A2 — Docs & Phase A Governance Setup"
type: feat
date: 2026-12-01
artifact_contract: ce-unified-plan/v1
artifact_readiness: implementation-ready
product_contract_source: ce-brainstorm
---

# Homingo Track A2 — Docs & Phase A Governance Setup

## Goal Capsule
Establish the repository's documentation (`docs/`), AI agent governance (`AGENTS.md`, `.agents/rules/`), automated lane/invariant gate (`scripts/check_repo.py`), and baseline ignore/env templates so the 3-person team (P1 Backend/Rules, P2 Agents/Evals, P3 React/Pitch) can branch and build in parallel with zero cross-lane conflicts.

## Product Contract & Scope
- **In Scope (this PR):**
  - `docs/USP.md` — Track A2 positioning and 4 concrete differentiators.
  - `docs/STEP_BY_STEP_GUIDE.md` & `docs/TEAM_PROMPTS.md` — Phases A–D execution runbook (Dec 1–2, 2026) and index to `TEAMS/`.
  - `TEAMS/` — Full 3-division prompt pack (`README.md`, `CONTRACTS.md`, `TEAM-1-antigravity-core-integrator/`, `TEAM-2-antigravity-agents-evals/`, `TEAM-3-antigravity-frontend-pitch/`).
  - `AGENTS.md` — Root entry point for AI coding tools with locked stack, 3-team lane map, and verification commands.
  - `.agents/rules/constraints.md` — Non-negotiable scope, PII/secret safety, integer-paise math, 2-agent pipeline, SQLite WAL, and React/Tailwind v4 constraints.
  - `.agents/rules/agent-rules.md` — 3-team lane boundaries, frozen contract governance, cross-lane request protocol, and verification gates.
  - `.agents/references/MASTER_SPEC.md` — Canonical specification synced to `TEAMS/CONTRACTS.md` and `backend/gstfirm/`.
  - `scripts/check_repo.py` — Executable pre-commit gate enforcing `backend/gstfirm/` lane allowlists, frozen files, banned imports, secret patterns, and Tailwind v4 rules.
  - `.gitignore` & `.env.example` — Safe defaults for Python, SQLite, Vite/React, and LLM env vars.
- **Out of Scope (deferred to `U1` / Phase B):**
  - `frontend/` Vite + React + Tailwind v4 scaffolding.
  - `backend/gstfirm/contracts.py`, `contracts/api-examples/`, `requirements.txt`, and `TEAM-1`/`TEAM-2`/`TEAM-3` feature code.

## Technical Implementation Plan
1. **Documentation (`docs/`):** Write `docs/USP.md`, `docs/STEP_BY_STEP_GUIDE.md`, and this plan file.
2. **Agent Governance:** Write `AGENTS.md` at repo root, `.agents/rules/constraints.md`, `.agents/rules/agent-rules.md`, and `.agents/references/MASTER_SPEC.md` (placeholder with explicit TODOs for Pydantic schemas, SQLite DDL, 20-invoice ground truth, HTTP routes, and eval formulas).
3. **Verification Gate & Repo Hygiene:** Write `scripts/check_repo.py`, `.gitignore`, and `.env.example`.
4. **Verification:**
   - Run `python scripts/check_repo.py --help` and `python -m py_compile scripts/check_repo.py` to confirm script validity.
   - Verify `git status` shows no secrets or unintended files.
5. **Delivery:** Commit on branch `docs/setup-governance-and-docs`, push to `origin`, and open a Pull Request against `main`.

