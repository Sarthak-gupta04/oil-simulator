"""Build a compact, dated snapshot from downloaded official source workbooks.

Run after placing the source files in backend/source_files. Raw downloads are
excluded from Git; market_snapshot.json and globe_fields.json are published.
"""
import csv
import json
from collections import defaultdict
from datetime import timedelta
from pathlib import Path

import pandas as pd
from openpyxl import load_workbook


BASE = Path(__file__).resolve().parent
SOURCES = BASE / "source_files"
MANIFEST = json.loads((BASE / "source_manifest.json").read_text(encoding="utf-8"))


def read_series(filename):
    """One EIA history workbook as a clean series, oldest value first."""
    frame = pd.read_excel(SOURCES / filename, sheet_name="Data 1", header=None, skiprows=3,
                          usecols=[0, 1], names=["date", "value"], engine="calamine")
    frame["date"] = pd.to_datetime(frame["date"])
    frame["value"] = pd.to_numeric(frame["value"], errors="coerce")
    series = frame.dropna().drop_duplicates("date").set_index("date")["value"].sort_index()
    if series.empty:
        raise ValueError(f"No values in {filename}")
    return series


def spot(filename):
    prices = read_series(filename)
    values = [{"date": day.strftime("%Y-%m-%d"), "usd_per_barrel": round(float(price), 2)}
              for day, price in prices.items()]
    cutoff = (prices.index[-1] - timedelta(days=366 * 5)).strftime("%Y-%m-%d")
    return values[-1], [item for item in values if item["date"] >= cutoff]


def weekly_pulse():
    names = ("weekly_stocks.xls", "weekly_production.xls", "weekly_refinery_inputs.xls")
    stocks, production, refineries = (read_series(name) for name in names)
    week = stocks.index[-1]
    if not week == production.index[-1] == refineries.index[-1]:
        raise ValueError("The three EIA weekly files end in different weeks")

    def daily_rate(series):
        return {"value_mbd": round(series.iloc[-1] / 1000, 3),
                "change_kbd": round(series.iloc[-1] - series.iloc[-2])}

    return {
        "week_ending": week.strftime("%Y-%m-%d"),
        "coverage": "United States",
        "commercial_crude_stocks": {
            "value_mmbbl": round(stocks.iloc[-1] / 1000, 1),
            "change_mmbbl": round((stocks.iloc[-1] - stocks.iloc[-2]) / 1000, 1),
        },
        "domestic_production": daily_rate(production),
        "refinery_inputs": daily_rate(refineries),
    }


def steo():
    book = load_workbook(SOURCES / "steo_latest.xlsx", read_only=True, data_only=True)
    last_historical = int(book["Dates"]["D7"].value)
    header = next(book["3atab"].iter_rows(min_row=3, max_row=3, values_only=True))
    first_year = next(int(cell) for cell in header if isinstance(cell, (int, float)) and 2000 < cell < 2100)
    index = (last_historical // 100 - first_year) * 12 + last_historical % 100 - 1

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
