"""Write the FastAPI OpenAPI schema to packages/contracts/openapi.json (run from apps/api)."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.main import app

out = Path(__file__).resolve().parents[3] / "packages" / "contracts" / "openapi.json"
out.write_text(json.dumps(app.openapi(), indent=2, sort_keys=True) + "\n", encoding="utf-8")
print(f"wrote {out}")
