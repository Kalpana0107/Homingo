"""Offline smoke check for the monthly close pipeline."""

from __future__ import annotations

import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from backend.gstfirm.contracts import CloseCreateRequest, CloseDetailResponse
from backend.gstfirm.pipeline import run_monthly_close


def main() -> int:
    create_path = REPO_ROOT / "contracts" / "api-examples" / "close_create.json"
    req = CloseCreateRequest.model_validate_json(create_path.read_text(encoding="utf-8"))
    result = run_monthly_close(req.policy, req.purchase_register, req.gstr2b)
    assert isinstance(result, CloseDetailResponse)
    assert result.summary.total_invoices == len(result.invoices)
    print("SMOKE OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

