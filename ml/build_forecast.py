"""Run the whole pipeline and write the JSON files that the website reads.

    python -m ml.build_forecast            # full backtest, then forecast
    python -m ml.build_forecast --quick    # skip the LSTM (for development)
"""
import argparse
import json
import time
from datetime import date, datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd

from . import backtest as bt
from .dataset import HORIZONS, PRICES_CSV, build_features, load_prices
from .shocks import detect_shocks, hormuz_comparison, largest_score, supply_events

ROOT = Path(__file__).resolve().parent
SITE_DATA = ROOT.parent / "frontend" / "src" / "data"
LOG = ROOT / "data" / "forecast_log.json"

VALIDATION = ("2005-01-01", "2016-01-01")
TEST_START = "2016-01-01"
FIRST_YEAR = 1995
FAN_LEVELS = [0.05, 0.1, 0.25, 0.5, 0.75, 0.9, 0.95]


def level_index(level):
    return int(np.flatnonzero(np.isclose(bt.LEVELS, level))[0])


def choose_model(data, quantiles):
    """Pick the model with the best average validation skill across horizons."""
    mask = bt.period_mask(data, *VALIDATION)
    totals = {name: [] for name in bt.VOL_MODELS}
    for horizon in HORIZONS:
        rows, _ = bt.score_ranges(data, quantiles[horizon], horizon, mask)
        for row in rows:
            totals[row["model"]].append(row["skill_pct"])
    averages = {name: round(float(np.mean(values)), 2) for name, values in totals.items() if values}
    return max(averages, key=averages.get), averages


def live_forecast(data, vol, model):
    """Price ranges from the latest close for each horizon."""
    price = float(data["wti"].iloc[-1])
    horizons = {}
    for horizon in HORIZONS:
        sigma = vol[model, horizon]
        scale = bt.latest_scale(data, sigma, horizon)
        returns = scale * sigma[-1] * np.sqrt(horizon / bt.TRADING_DAYS)
        horizons[str(horizon)] = {
            "annual_vol_pct": round(float(sigma[-1] * 100), 1),
            "levels": [float(level) for level in bt.LEVELS],
            "prices": [round(float(value), 2) for value in price * np.exp(returns)],
        }
    return price, horizons


def fan(price, horizons, start):
    """Join the tested horizons with a square-root-of-time interpolation."""
    knots = np.sqrt([0, *HORIZONS])
    days = np.arange(0, max(HORIZONS) + 1)
    columns = {}
    for level in FAN_LEVELS:
        index = level_index(level)
        logs = [0.0] + [np.log(horizons[str(h)]["prices"][index] / price) for h in HORIZONS]
        columns[f"p{round(level * 100):02d}"] = price * np.exp(np.interp(np.sqrt(days), knots, logs))
    dates = pd.bdate_range(start, periods=len(days))
    return [{"day": int(day), "date": dates[day].strftime("%Y-%m-%d"),
             **{key: round(float(values[day]), 2) for key, values in columns.items()}} for day in days]


def calibration(data, quantiles, horizon, mask):
    """How often did prices land below each forecast level?"""
    outcome = data[f"target_ret_{horizon}"].to_numpy()
    usable = mask & np.isfinite(outcome) & np.isfinite(quantiles[:, 0])
    observed = (outcome[usable, None] <= quantiles[usable]).mean(axis=0)
    return [{"expected_pct": round(100 * float(level), 1), "observed_pct": round(100 * float(share), 1)}
            for level, share in zip(bt.LEVELS, observed)]


def coverage_by_year(data, quantiles, horizon, mask):
    outcome = data[f"target_ret_{horizon}"].to_numpy()
    usable = mask & np.isfinite(outcome) & np.isfinite(quantiles[:, 0])
    years = data.index.year.to_numpy()
    return [{"year": int(year), "coverage_pct": round(100 * bt.coverage(
        outcome[usable & (years == year)], quantiles[usable & (years == year)]), 1),
        "days": int((usable & (years == year)).sum())} for year in np.unique(years[usable])]


def game_rounds(data, quantiles, horizon=20, count=40, seed=7):
    """Past moments for the 'beat the model' game, all from the test period."""
    outcome = data[f"target_ret_{horizon}"].to_numpy()
    usable = np.flatnonzero(bt.period_mask(data, TEST_START) & np.isfinite(outcome) & np.isfinite(quantiles[:, 0]))
    spaced = usable[::horizon]
    picks = np.sort(np.random.default_rng(seed).choice(spaced, min(count, len(spaced)), replace=False))
    prices = data["wti"].to_numpy()
    low, mid, high = (level_index(level) for level in (0.1, 0.5, 0.9))
    return [{
        "date": data.index[row].strftime("%Y-%m-%d"),
        "history": [round(float(value), 2) for value in prices[row - 89:row + 1]],
        "future": [round(float(value), 2) for value in prices[row + 1:row + horizon + 1]],
        "low": round(float(prices[row] * np.exp(quantiles[row, low])), 2),
        "mid": round(float(prices[row] * np.exp(quantiles[row, mid])), 2),
        "high": round(float(prices[row] * np.exp(quantiles[row, high])), 2),
    } for row in picks]


def update_log(path, prices, issued_for, price, horizons, model):
    """Append today's forecast once, and score older ones that have matured.

    Past forecasts are never edited: only their outcome is filled in.
    """
    log = json.loads(path.read_text(encoding="utf-8")) if path.exists() else []
    if not any(entry["from"] == issued_for for entry in log):
        low, high = level_index(0.1), level_index(0.9)
        log.append({
            "from": issued_for, "issued_on": date.today().isoformat(), "model": model, "price": price,
            "ranges": {str(h): {"low": horizons[str(h)]["prices"][low],
                                "high": horizons[str(h)]["prices"][high],
                                "actual": None, "actual_date": None} for h in HORIZONS},
        })
    for entry in log:
        start = prices.index.get_indexer([pd.Timestamp(entry["from"])])[0]
        for horizon, item in entry["ranges"].items():
            row = start + int(horizon)
            if start >= 0 and item["actual"] is None and row < len(prices):
                item["actual"] = round(float(prices["wti"].iloc[row]), 2)
                item["actual_date"] = prices.index[row].strftime("%Y-%m-%d")
    path.write_text(json.dumps(log, indent=2) + "\n", encoding="utf-8")
    return log


def write_json(path, content, indent=None):
    separators = None if indent else (",", ":")
    path.write_text(json.dumps(content, indent=indent, separators=separators) + "\n", encoding="utf-8")
    print(f"  {path.name}: {path.stat().st_size / 1024:.0f} KB")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--quick", action="store_true", help="skip the LSTM")
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--prices", type=Path, default=PRICES_CSV)
    parser.add_argument("--out", type=Path, default=SITE_DATA, help="folder for the JSON files")
    parser.add_argument("--log", type=Path, default=LOG)
    args = parser.parse_args()
    began = time.time()

    prices = load_prices(args.prices)
    data = build_features(prices)
    first_year = max(FIRST_YEAR, data.index[0].year + 3)
    vol, point = bt.walk_forward(data, first_year, args.workers, neural=not args.quick)
    print(f"walk-forward finished in {time.time() - began:.0f}s")

    quantiles = {h: {name: bt.calibrated_quantiles(data, vol[name, h], h)
                     for name in bt.VOL_MODELS if np.isfinite(vol[name, h]).any()} for h in HORIZONS}
    chosen, validation_skill = choose_model(data, quantiles)
    test = bt.period_mask(data, TEST_START)
    if args.quick:
        point.pop("lstm")

    ranges, counts = {}, {}
    for horizon in HORIZONS:
        ranges[str(horizon)], counts[str(horizon)] = bt.score_ranges(data, quantiles[horizon], horizon, test)
    points, point_count = bt.score_points(data, point, test)

    price, horizons = live_forecast(data, vol, chosen)
    through = data.index[-1].strftime("%Y-%m-%d")
    path = fan(price, horizons, through)
    recent = (data.index[-1] - pd.DateOffset(years=5)).strftime("%Y-%m-%d")
    shocks = detect_shocks(data)
    log = update_log(args.log, prices, through, price, horizons, chosen)

    write_json(args.out / "forecast.json", {
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "data_from": prices.index[0].strftime("%Y-%m-%d"),
        "data_through": through, "observations": len(prices),
        "model": chosen, "price": price, "horizons": horizons, "fan": path,
        "validation": {"from": VALIDATION[0], "to": VALIDATION[1], "average_skill_pct": validation_skill},
        "test": {"from": TEST_START, "days": counts, "ranges": ranges,
                 "points": points, "point_days": point_count},
        "calibration": calibration(data, quantiles[20][chosen], 20, test),
        "coverage_by_year": coverage_by_year(data, quantiles[20][chosen], 20, test),
        "supply_events": supply_events(prices), "hormuz": hormuz_comparison(prices),
        "recent_shocks": [item for item in shocks if item["date"] >= recent and item["label"]],
        "log": log,
    }, indent=1)
    weekly = prices["wti"].resample("W-FRI").last().dropna()
    write_json(args.out / "shocks.json", {
        "shocks": shocks,
        "hormuz_start": largest_score(data, "2026-02-28", "2026-03-31"),
        "weekly": [[day.strftime("%Y-%m-%d"), round(float(value), 2)] for day, value in weekly.items()],
    })
    write_json(args.out / "game_rounds.json", game_rounds(data, quantiles[20][chosen]))

    print(f"chosen on {VALIDATION[0][:4]}-2015: {chosen}  {validation_skill}")
    for horizon in HORIZONS:
        print(f"test {horizon}d ({counts[str(horizon)]} days)")
        for row in ranges[str(horizon)]:
            print("   ", row)
    print("point forecasts", *points, sep="\n    ")
    print(f"total {time.time() - began:.0f}s")


if __name__ == "__main__":
    main()
