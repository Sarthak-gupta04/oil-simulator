"""Download the newest EIA files and update every dataset that depends on them.

    python -m ml.refresh           # download, check, then update prices and snapshot
    python -m ml.build_forecast    # retrain and write the forecast for the site

Prices are required: if either series fails its checks, nothing is written. The
weekly and monthly files are optional, and the last good values are kept with
their own dates if one of them is unavailable. Rig counts and JODI totals are
still added by hand through ``backend/build_snapshot.py``.
"""
import json
import urllib.request
from pathlib import Path

import pandas as pd

from backend import build_snapshot as snapshot_tools

from .dataset import PRICES_CSV

ROOT = Path(__file__).resolve().parent.parent
SOURCE_FILES = snapshot_tools.SOURCES
SNAPSHOTS = [ROOT / "backend" / "market_snapshot.json",
             ROOT / "frontend" / "src" / "data" / "market_snapshot.json"]

HISTORY = "https://www.eia.gov/dnav/pet/hist_xls/"
PRICE_FILES = {
    "wti_daily.xls": HISTORY + "RWTCd.xls",
    "brent_daily.xls": HISTORY + "RBRTEd.xls",
    "wti_futures.xls": HISTORY + "RCLC1d.xls",  # ends in April 2024
}
WEEKLY_FILES = {
    "weekly_stocks.xls": HISTORY + "WCESTUS1w.xls",
    "weekly_production.xls": HISTORY + "WCRFPUS2w.xls",
    "weekly_refinery_inputs.xls": HISTORY + "WCRRIUS2w.xls",
}
MONTHLY_FILES = {"steo_latest.xlsx": "https://www.eia.gov/outlooks/steo/xls/STEO_m.xlsx"}
FILL_BEFORE = "2016-01-01"  # the test years use only observed spot prices


def download(files):
    SOURCE_FILES.mkdir(parents=True, exist_ok=True)
    for name, url in files.items():
        with urllib.request.urlopen(url, timeout=60) as response:
            content = response.read()
        if len(content) < 1000:
            raise ValueError(f"{url} returned only {len(content)} bytes")
        (SOURCE_FILES / name).write_bytes(content)
        print(f"  downloaded {name} ({len(content) / 1024:.0f} KB)")


def fill_gaps(spot, futures):
    """Fill days that are missing from EIA's spot file, before the test years.

    EIA's WTI file skips about 700 trading days, up to two weeks at a time. The
    front-month future traded on those days, so its price is used, shifted by the
    last known difference between the two. Only earlier days set that shift.
    """
    missing = futures.index.difference(spot.index)
    missing = missing[(missing > spot.index[0]) & (missing < FILL_BEFORE)]
    gap = (spot - futures).dropna().reindex(missing, method="ffill")
    return futures[missing] + gap


def merge_prices(wti, brent, futures):
    filled = fill_gaps(wti, futures)
    prices = pd.DataFrame({"wti": pd.concat([wti, filled]), "brent": brent}).round(2)
    prices["filled"] = prices.index.isin(filled.index).astype(int)
    prices["futures"] = futures.round(2)
    return prices[prices["wti"].notna()]


def check_prices(new, old):
    """Refuse a download that is shorter, older or wildly different."""
    if new.index[-1] < old.index[-1]:
        raise ValueError(f"New prices end {new.index[-1]:%Y-%m-%d}, before {old.index[-1]:%Y-%m-%d}")
    if len(new) < len(old):
        raise ValueError(f"New file has {len(new)} days, fewer than the {len(old)} already stored")
    shared = new.index.intersection(old.index)
    changed = (new.loc[shared, "wti"] - old.loc[shared, "wti"]).abs() > 1
    if changed.mean() > 0.01:
        raise ValueError(f"{changed.sum()} past WTI prices changed by more than $1")


def update_snapshot(snapshot):
    """Return the snapshot with fresh prices and any optional data that worked."""
    updated = {**snapshot, "sources": snapshot_tools.MANIFEST}
    updated["wti"], updated["wti_history"] = snapshot_tools.spot("wti_daily.xls")
    updated["brent"], updated["brent_history"] = snapshot_tools.spot("brent_daily.xls")
    for key, files, build in (("weekly", WEEKLY_FILES, snapshot_tools.weekly_pulse),
                              ("balance", MONTHLY_FILES, snapshot_tools.steo)):
        try:
            download(files)
            updated[key] = build()
        except Exception as error:  # the page keeps the last good values, with their dates
            print(f"  kept the previous {key} data: {error}")
    return updated


def main():
    print("Prices")
    download(PRICE_FILES)
    prices = merge_prices(*(snapshot_tools.read_series(name) for name in PRICE_FILES))
    check_prices(prices, pd.read_csv(PRICES_CSV, parse_dates=["date"]).set_index("date"))

    print("Weekly and monthly data")
    updated = update_snapshot(json.loads(SNAPSHOTS[0].read_text(encoding="utf-8")))

    prices.to_csv(PRICES_CSV, index_label="date", date_format="%Y-%m-%d")
    for path in SNAPSHOTS:
        path.write_text(json.dumps(updated, indent=2), encoding="utf-8")
    print(f"{len(prices)} days of prices ({prices['filled'].sum()} filled), up to {prices.index[-1]:%Y-%m-%d}; WTI ${updated['wti']['usd_per_barrel']}")


if __name__ == "__main__":
    main()
