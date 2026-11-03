"""Write the OpenAPI schema to backend/openapi.json (input for the frontend's typed client).

    uv run python -m app.export_openapi
"""
import json

from app.config import BACKEND_DIR
from app.main import create_app


def main() -> None:
    out = BACKEND_DIR / "openapi.json"
    schema = create_app().openapi()
    out.write_text(json.dumps(schema, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {out} ({len(schema['paths'])} paths)")


if __name__ == "__main__":
    main()
