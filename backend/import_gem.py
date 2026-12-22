"""Import a user-supplied GEM workbook without inventing field attributes.

The default selection keeps offshore coordinates, matching the current map.
GEM's location and status fields describe extraction units, not active rigs.
"""
import argparse
import json
import math
import re
from pathlib import Path

from openpyxl import load_workbook


BASE = Path(__file__).resolve().parent


def text(value):
    return str(value).strip() if value is not None and str(value).strip() else "Unknown"


def year_info(value):
    """Keep a dated workbook's expected years distinct from observed milestones."""
    if isinstance(value, int) and 1800 <= value <= 2100:
        return {"year": value, "expected": False}
    match = re.fullmatch(r"(18\d{2}|19\d{2}|20\d{2}|2100)(?:\s*\(expected\))?", text(value), re.I)
    if not match:
        return None
    return {"year": int(match.group(1)), "expected": "expected" in text(value).lower()}


def field_from_record(record, lat, lng):
    return {"id": text(record["Unit ID"]), "name": text(record["Unit Name"]),
            "operator": text(record.get("Operator")), "country": text(record["Country"]),
            "status": text(record["Status"]), "fuel_type": text(record.get("Fuel type")),
            "lat": round(lat, 6), "lng": round(lng, 6),
            "discovery": year_info(record.get("Discovery year")),
            "fid": year_info(record.get("FID Year")),
            "production_start": year_info(record.get("Production start year")),
            "wiki_url": record.get("Wiki URL") if str(record.get("Wiki URL") or "").startswith("https://www.gem.wiki/") else None}


def import_workbook(path, offshore_only=True, retain_ids=None):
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
        identifier = text(record["Unit ID"])
        if identifier == "Unknown" or identifier in seen:
            continue
        if retain_ids is not None:
            if identifier not in retain_ids:
                continue
        elif offshore_only:
            from global_land_mask import globe
            if globe.is_land(lat, lng):
                continue
        seen.add(identifier)
        result.append(field_from_record(record, lat, lng))
    if not result:
        raise ValueError("No valid field locations found; no published file was changed.")
    return result


def light_fields(fields):
    """Position and colour group only, so the home page globe loads fast."""
    def group(status):
        if status.lower() == "operating":
            return 0
        planned = ("development", "discovered", "exploration")
        return 1 if any(word in status.lower() for word in planned) else 2

    return [[round(item["lat"], 2), round(item["lng"], 2), group(item["status"])] for item in fields]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("workbook", type=Path)
    parser.add_argument("--vintage", required=True, help="GEM release month, YYYY-MM")
    parser.add_argument("--all-locations", action="store_true", help="Include onshore points too")
    parser.add_argument("--retain-selection", action="store_true", help="Enrich only IDs already in globe_fields.json")
    args = parser.parse_args()
    if len(args.vintage) != 7 or args.vintage[4] != "-":
        parser.error("--vintage must be YYYY-MM")
    retain_ids = None
    if args.retain_selection:
        retain_ids = {item["id"] for item in json.loads((BASE / "globe_fields.json").read_text(encoding="utf-8"))}
    fields = import_workbook(args.workbook, not args.all_locations, retain_ids)
    encoded = json.dumps(fields, separators=(",", ":"))
    (BASE / "globe_fields.json").write_text(encoded, encoding="utf-8")
    site_data = BASE.parent / "frontend" / "src" / "data"
    (site_data / "globe_fields.json").write_text(encoded, encoding="utf-8")
    (site_data / "fields_lite.json").write_text(json.dumps(light_fields(fields), separators=(",", ":")), encoding="utf-8")
    meta = {"vintage": args.vintage, "unit": "oil and gas extraction field or project",
            "selection": "Offshore coordinates retained from prior selection" if args.retain_selection else "All valid coordinates" if args.all_locations else "Offshore coordinates by land mask"}
    (BASE / "field_meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(f"Imported {len(fields)} GEM extraction units from {args.vintage}")
    print("Run build_snapshot.py to update the market snapshot's field vintage.")


if __name__ == "__main__":
    main()
