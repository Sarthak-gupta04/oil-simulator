"""Find abnormal days and measure how prices reacted to real supply losses."""
import json
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent
EVENTS = json.loads((ROOT / "data" / "events.json").read_text(encoding="utf-8"))


def detect_shocks(data, threshold=4.0, quiet_days=20):
    """Flag days whose move is ``threshold`` times what the day before implied.

    The expected size uses only earlier days. Nearby flags are merged into the
    largest one, so one crisis does not fill the list. No news is used here;
    ``events.json`` only names a flag after it has been found.

    The spot price can jump because it switches contract month. Where futures
    prices exist, a flag counts only if they moved at least half as much.
    """
    score = shock_scores(data).to_numpy()
    futures_move = np.log(data["futures"].where(data["futures"] > 0)).diff()
    confirmed = ~(futures_move / data["ret_1"] < 0.5).to_numpy()
    order = np.argsort(-np.abs(np.nan_to_num(score)))
    kept = []
    for row in order:
        if not np.isfinite(score[row]) or abs(score[row]) < threshold:
            break
        if confirmed[row] and all(abs(row - other) > quiet_days for other in kept):
            kept.append(row)

    prices = data["wti"].to_numpy()
    shocks = []
    for row in sorted(kept):
        date = data.index[row]
        event = label_for(date)
        shocks.append({
            "date": date.strftime("%Y-%m-%d"),
            "move_pct": round(float(np.expm1(data["ret_1"].iloc[row]) * 100), 1),
            "score": round(float(score[row]), 1),
            "before": round(float(prices[row - 1]), 2),
            "after": round(float(prices[row]), 2),
            "label": event["label"] if event else None,
            "source": event["source"] if event else None,
        })
    return shocks


def shock_scores(data):
    """Each day's move divided by the size that earlier days implied."""
    return data["ret_1"] / (data["vol_ewma"].shift(1) / np.sqrt(252))


def largest_score(data, start, end):
    """The most unusual day in a period, flagged or not."""
    scores = shock_scores(data)[start:end]
    day = scores.abs().idxmax()
    return {"date": day.strftime("%Y-%m-%d"), "score": round(float(abs(scores[day])), 1)}


def label_for(date):
    for event in EVENTS["labels"]:
        if pd.Timestamp(event["from"]) <= date <= pd.Timestamp(event["to"]):
            return event
    return None


def supply_events(prices, window=30):
    """Price reaction per 1 mb/d for supply losses with a published size.

    Compares the average of the 20 trading days before each event with the
    average of the ``window`` trading days after it. Many things move prices at
    once, so this measures association, not a clean cause.
    """
    rows = []
    for event in EVENTS["supply_losses"]:
        start = prices.index.searchsorted(pd.Timestamp(event["date"]))
        if start < 20 or start + window > len(prices):
            continue
        row = {key: event[key] for key in ("name", "date", "loss_mbd", "source")}
        for grade in ("wti", "brent"):
            before = prices[grade].iloc[start - 20:start].mean()
            after = prices[grade].iloc[start:start + window].mean()
            row[f"{grade}_before"] = round(float(before), 2)
            row[f"{grade}_after"] = round(float(after), 2)
            row[f"{grade}_usd_per_mbd"] = round(float((after - before) / event["loss_mbd"]), 2)
            row[f"{grade}_pct_per_mbd"] = round(float(100 * (after / before - 1) / event["loss_mbd"]), 1)
        rows.append(row)
    return rows


def hormuz_comparison(prices):
    """Compare the quarterly flow loss through Hormuz with quarterly prices."""
    flows = EVENTS["hormuz_flow_mbd"]
    quarters = []
    for quarter, flow in flows["quarters"].items():
        period = pd.Period(quarter, freq="Q")
        days = prices[(prices.index >= period.start_time) & (prices.index <= period.end_time)]
        if len(days):
            quarters.append({
                "quarter": quarter, "flow_mbd": flow,
                "wti": round(float(days["wti"].mean()), 2),
                "brent": round(float(days["brent"].mean()), 2),
                "days": len(days),
            })
    lost = flows["lost_production"]
    return {
        "quarters": quarters, "source": flows["source"], "note": flows["note"],
        "lost_production_mbd": round(float(np.mean(list(lost["months_mbd"].values()))), 1),
        "lost_production_source": lost["source"],
    }
