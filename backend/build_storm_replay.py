"""Create a compact, dated Gulf storm replay from NOAA's Atlantic HURDAT2 file.

Usage: python backend/build_storm_replay.py path/to/hurdat2.txt
The source is linked at https://www.nhc.noaa.gov/data/ .
"""
import argparse
import json
from pathlib import Path


BASE = Path(__file__).resolve().parent
SELECTED = {(2017, "HARVEY"), (2020, "LAURA"), (2021, "IDA"),
            (2024, "BERYL"), (2024, "FRANCINE")}


def coordinate(value):
    number = float(value[:-1])
    return -number if value[-1] in "SW" else number


def build(path):
    storms = []
    current = None
    for line in path.read_text(encoding="utf-8").splitlines():
        cells = [part.strip() for part in line.split(",")]
        if cells[0].startswith("AL") and len(cells[0]) == 8:
            year = int(cells[0][-4:])
            current = {"id": cells[0], "name": cells[1].title(), "year": year, "points": []} if (year, cells[1]) in SELECTED else None
            if current:
                storms.append(current)
        elif current and len(cells) >= 8:
            try:
                point = {"time": f"{cells[0][:4]}-{cells[0][4:6]}-{cells[0][6:]} {cells[1][:2]}:{cells[1][2:]} UTC",
                         "lat": coordinate(cells[4]), "lng": coordinate(cells[5]),
                         "status": cells[3], "wind_kt": int(cells[6])}
            except (ValueError, IndexError):
                continue
            if 15 <= point["lat"] <= 34 and -99 <= point["lng"] <= -80:
                current["points"].append(point)
    storms = [storm for storm in storms if len(storm["points"]) >= 2]
    if len(storms) != len(SELECTED):
        raise ValueError(f"Expected {len(SELECTED)} Gulf tracks, found {len(storms)}")
    return {"source": "https://www.nhc.noaa.gov/data/", "source_file": path.name,
            "region": "Gulf of Mexico segment (15–34°N, 99–80°W)", "storms": storms}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("hurdat2", type=Path)
    args = parser.parse_args()
    data = build(args.hurdat2)
    output = BASE.parent / "frontend" / "src" / "data" / "storm_replays.json"
    output.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    print(f"Saved {len(data['storms'])} NOAA tracks to {output}")
