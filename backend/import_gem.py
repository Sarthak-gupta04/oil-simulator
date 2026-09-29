"""Import a user-supplied GEM workbook without inventing field attributes.

The default selection keeps offshore coordinates, matching the current map.
GEM's location and status fields describe extraction units, not active rigs.
"""
import argparse
import json
import math
from pathlib import Path

from global_land_mask import globe
from openpyxl import load_workbook


BASE = Path(__file__).resolve().parent


def text(value):
    return str(value).strip() if value is not None and str(value).strip() else "Unknown"


def import_workbook(path, offshore_only=True):
    book = load_workbook(path, read_only=True, data_only=True)
    if "Main data" not in book.sheetnames:
        raise ValueError("GEM workbook needs a 'Main data' sheet; inspect the new release's sheet names.")
    rows = book["Main data"].iter_rows(values_only=True)
    headings = next(rows)
    required = {"Unit ID", "Unit Name", "Country", "Latitude", "Longitude", "Status"}
    missing = required - set(headings)
    if missing:
        raise ValueError(f"GEM workbook missing expected columns: {sorted(missing)}")
    result = []
    seen = set()
    for values in rows:
        record = dict(zip(headings, values))
        try:
            lat, lng = float(record["Latitude"]), float(record["Longitude"])
        except (ValueError, TypeError):
            continue
        if not (math.isfinite(lat) and math.isfinite(lng) and -90 <= lat <= 90 and -180 <= lng <= 180):
            continue
        if offshore_only and globe.is_land(lat, lng):
            continue
        identifier = text(record["Unit ID"])
        if identifier == "Unknown" or identifier in seen:
            continue
        seen.add(identifier)
        result.append({"id": identifier, "name": text(record["Unit Name"]),
                       "operator": text(record.get("Operator")), "country": text(record["Country"]),
                       "status": text(record["Status"]), "lat": round(lat, 6), "lng": round(lng, 6)})
    if not result:
        raise ValueError("No valid field locations found; no published file was changed.")
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("workbook", type=Path)
    parser.add_argument("--vintage", required=True, help="GEM release month, YYYY-MM")
    parser.add_argument("--all-locations", action="store_true", help="Include onshore points too")
    args = parser.parse_args()
    if len(args.vintage) != 7 or args.vintage[4] != "-":
        parser.error("--vintage must be YYYY-MM")
    fields = import_workbook(args.workbook, not args.all_locations)
    encoded = json.dumps(fields, separators=(",", ":"))
    (BASE / "globe_fields.json").write_text(encoded, encoding="utf-8")
    frontend = BASE.parent / "frontend" / "src" / "data" / "globe_fields.json"
    frontend.write_text(encoded, encoding="utf-8")
    meta = {"vintage": args.vintage, "unit": "oil and gas extraction field or project",
            "selection": "All valid coordinates" if args.all_locations else "Offshore coordinates by land mask"}
    (BASE / "field_meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(f"Imported {len(fields)} GEM extraction units from {args.vintage}")
    print("Run build_snapshot.py to update the market snapshot's field vintage.")


if __name__ == "__main__":
    main()
