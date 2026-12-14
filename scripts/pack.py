#!/usr/bin/env python3
"""Package the AITU LMS Dark Theme Firefox extension into a clean .xpi archive."""

from __future__ import annotations

import json
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXT_DIR = ROOT / "extension"
DIST_DIR = ROOT / "dist"


def main() -> int:
    manifest_path = EXT_DIR / "manifest.json"
    if not manifest_path.is_file():
        print(f"ERROR: Missing manifest at {manifest_path}", file=sys.stderr)
        return 1

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    version = manifest.get("version", "1.0.0")
    output_path = DIST_DIR / f"aitu-lms-dark-v{version}.xpi"

    # Verify all referenced files exist
    expected: list[str] = []
    for icon_path in manifest.get("icons", {}).values():
        expected.append(icon_path)
    for icon_path in manifest.get("action", {}).get("default_icon", {}).values():
        expected.append(icon_path)
    popup_path = manifest.get("action", {}).get("default_popup")
    if popup_path:
        expected.append(popup_path)
    for cs in manifest.get("content_scripts", []):
        expected.extend(cs.get("css", []))
        expected.extend(cs.get("js", []))

    missing = [rel for rel in expected if not (EXT_DIR / rel).is_file()]
    if missing:
        print(f"ERROR: Missing files referenced in manifest: {missing}", file=sys.stderr)
        return 1

    DIST_DIR.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(output_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for file_path in sorted(EXT_DIR.rglob("*")):
            if file_path.is_file() and not file_path.name.startswith("."):
                arcname = file_path.relative_to(EXT_DIR).as_posix()
                zf.write(file_path, arcname)

    size_kb = output_path.stat().st_size / 1024
    print(f"Built {output_path} ({size_kb:.1f} KiB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
