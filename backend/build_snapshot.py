"""Build a compact, dated snapshot from downloaded official source workbooks.

Run after placing the source files in backend/source_files. Raw downloads are
excluded from Git; market_snapshot.json and globe_fields.json are published.
"""
import csv
import json
from collections import defaultdict
from datetime import datetime, timedelta
from pathlib import Path

import pandas as pd
from openpyxl import load_workbook


BASE = Path(__file__).resolve().parent
SOURCES = BASE / "source_files"
MANIFEST = json.loads((BASE / "source_manifest.json").read_text(encoding="utf-8"))


def spot(filename):
    frame = pd.read_excel(SOURCES / filename, sheet_name="Data 1", header=None)
    values = []
    for date, value in frame.iloc[:, :2].itertuples(index=False, name=None):
        day = pd.to_datetime(date, errors="coerce")
        price = pd.to_numeric(value, errors="coerce")
        if pd.notna(day) and pd.notna(price):
            values.append({"date": day.strftime("%Y-%m-%d"), "usd_per_barrel": round(float(price), 2)})
    if not values:
        raise ValueError(f"No spot prices in {filename}")
    cutoff = (datetime.fromisoformat(values[-1]["date"]) - timedelta(days=366 * 5)).date().isoformat()
    return values[-1], [item for item in values if item["date"] >= cutoff]


def weekly_pulse():
    stocks = json.loads((SOURCES / "eia_weekly_stocks.json").read_text(encoding="utf-8"))
    meta = stocks["metadata"]
    series = [item for item in stocks["data"]["U.S."]["time_series"] if item["value"] is not None]
    if len(series) < 2:
        raise ValueError("EIA weekly stocks history needs two observations")
    current, previous = series[-1], series[-2]
    if current["date"] != meta["time_period"]["end_date"]:
        raise ValueError("EIA stock observation date does not match metadata")

    with (SOURCES / "eia_weekly_table1.csv").open(newline="", encoding="cp1252") as stream:
        rows = list(csv.reader(stream))
    supply_header = next((row for row in rows if len(row) > 3 and row[:2] == ["STUB_1", "STUB_2"]), None)
    if not supply_header:
        raise ValueError("EIA weekly balance sheet supply header not found")
    week_ending = datetime.strptime(supply_header[2], "%m/%d/%y").date().isoformat()
    if week_ending != current["date"]:
        raise ValueError("EIA weekly stocks and balance sheet have different week endings")

    def supply(label):
        match = next((row for row in rows if len(row) > 3 and label in row[1]), None)
        if not match:
            raise ValueError(f"EIA weekly balance sheet missing {label}")
        now = float(match[2].replace(",", ""))
        prior = float(match[3].replace(",", ""))
        return {"value_mbd": round(now / 1000, 3), "change_kbd": round(now - prior)}

    return {
        "week_ending": week_ending,
        "release_date": meta["release_date"],
        "coverage": "United States",
        "commercial_crude_stocks": {
            "value_mmbbl": round(current["value"] / 1000, 1),
            "change_mmbbl": round((current["value"] - previous["value"]) / 1000, 1),
        },
        "domestic_production": supply("Domestic Production"),
        "refinery_inputs": supply("Crude Oil Input to Refineries"),
    }


def steo():
    book = load_workbook(SOURCES / "steo_latest.xlsx", read_only=True, data_only=True)
    last_historical = int(book["Dates"]["D7"].value)
    index = (last_historical // 100 - 2022) * 12 + last_historical % 100 - 1

    def value(sheet, code):
        for row in book[sheet].iter_rows(values_only=True):
            if row[0] == code:
                return round(float(row[index + 2]), 2)
        raise ValueError(f"Missing STEO code {code}")

    return {
        "month": f"{last_historical // 100:04d}-{last_historical % 100:02d}",
        "supply_mbd": value("3atab", "papr_world"),
        "demand_mbd": value("3atab", "patc_world"),
        "status": "historical estimate (not STEO forecast)",
    }


def baker():
    book = load_workbook(SOURCES / "baker_worldwide_latest.xlsx", read_only=True, data_only=True)
    sheet = book["WW Breakdown"]
    month = sheet["C3"].value.strftime("%Y-%m")
    # The first category block is international; later blocks are North America.
    international_offshore = sheet["C6"].value
    return {"month": month, "international_offshore_rigs": round(float(international_offshore)),
            "coverage_note": "Baker Hughes international series; excludes some countries and U.S./Canada."}


def jodi():
    totals = defaultdict(lambda: {"countries": set(), "kbd": 0.0})
    candidates = sorted(SOURCES.glob("jodi_primary_*.csv"))
    if not candidates:
        raise FileNotFoundError("No JODI primary annual CSV in source_files")
    for file in candidates[-1:]:
        with file.open(newline="", encoding="utf-8-sig") as stream:
            for row in csv.DictReader(stream):
                if (row["ENERGY_PRODUCT"], row["FLOW_BREAKDOWN"], row["UNIT_MEASURE"]) != ("CRUDEOIL", "INDPROD", "KBD"):
                    continue
                try:
                    amount = float(row["OBS_VALUE"])
                except ValueError:
                    continue
                key = row["TIME_PERIOD"]
                totals[key]["countries"].add(row["REF_AREA"])
                totals[key]["kbd"] += amount
    month = max(totals)
    return {"month": month, "reporting_countries": len(totals[month]["countries"]),
            "reported_crude_mbd": round(totals[month]["kbd"] / 1000, 2),
            "coverage_note": "Sum of reporting countries only; not a world production total."}


def main():
    wti, wti_history = spot("wti_daily.xls")
    brent, brent_history = spot("brent_daily.xls")
    snapshot = {
        "wti": wti, "brent": brent, "wti_history": wti_history,
        "brent_history": brent_history, "balance": steo(),
        "rigs": baker(), "jodi": jodi(), "weekly": weekly_pulse(),
        "sources": MANIFEST,
        "field_vintage": json.loads((BASE / "field_meta.json").read_text(encoding="utf-8"))["vintage"],
    }
    (BASE / "market_snapshot.json").write_text(json.dumps(snapshot, indent=2), encoding="utf-8")
    field_data = json.loads((BASE / "globe_fields.json").read_text(encoding="utf-8"))
    frontend_data = BASE.parent / "frontend" / "src" / "data"
    frontend_data.mkdir(parents=True, exist_ok=True)
    (frontend_data / "market_snapshot.json").write_text(json.dumps(snapshot, indent=2), encoding="utf-8")
    (frontend_data / "globe_fields.json").write_text(json.dumps(field_data, separators=(",", ":")), encoding="utf-8")
    print(f"WTI {wti}; Brent {brent}; {len(field_data)} verified field records")


if __name__ == "__main__":
    main()
