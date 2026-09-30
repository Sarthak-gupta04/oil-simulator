"""Prepare the public VEDAS India oil and gas well layer for the globe.

Input: the GeoJSONL release derived from VEDAS by DataMeet. The 2020 layer
records well locations, not active drilling rigs or current production.
"""

import argparse
import json
import math
from pathlib import Path


SOURCE = "https://vedas.sac.gov.in/energymap/view/powergis.jsp"
RELEASE = "https://github.com/ramSeraph/indian_power_infra/releases/tag/power-sources"
DEFAULT_OUTPUT = Path(__file__).resolve().parent.parent / "frontend" / "src" / "data" / "india_wells.json"


def prepare(source):
    locations = {}
    record_count = 0
    for line in source:
        feature = json.loads(line)
        if feature.get("geometry", {}).get("type") != "Point":
            continue
        coordinates = feature["geometry"].get("coordinates", [])
        if len(coordinates) < 2:
            continue
        lng, lat = coordinates[:2]
        if not (isinstance(lat, (int, float)) and isinstance(lng, (int, float))
                and math.isfinite(lat) and math.isfinite(lng) and -90 <= lat <= 90 and -180 <= lng <= 180):
            continue
        properties = feature.get("properties") or {}
        name = str(properties.get("well_name") or "").strip()
        if not name:
            continue
        key = (lat, lng)
        if key not in locations:
            locations[key] = {"id": f"vedas-{properties.get('gid')}", "lat": lat, "lng": lng,
                              "count": 0, "names": [], "operators": []}
        location = locations[key]
        location["count"] += 1
        if name not in location["names"]:
            location["names"].append(name)
        operator = str(properties.get("operator") or "").strip()
        if operator and operator not in location["operators"]:
            location["operators"].append(operator)
        record_count += 1
    if not record_count:
        raise ValueError("No valid well coordinates found")
    return {"vintage": "2020", "unit": "recorded oil and gas well",
            "source": SOURCE, "release": RELEASE, "record_count": record_count,
            "locations": list(locations.values())}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path, help="VEDAS well GeoJSONL")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    with args.source.open(encoding="utf-8") as source:
        data = prepare(source)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    print(f"Prepared {data['record_count']} wells at {len(data['locations'])} coordinates")


if __name__ == "__main__":
    main()
