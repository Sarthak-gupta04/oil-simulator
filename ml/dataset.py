"""Load daily spot prices and turn them into features that only use the past.

Every feature on row ``t`` is known at the close of day ``t``. Every target on
row ``t`` describes the days after ``t``. Keeping that split in one place is
what makes the backtest in ``backtest.py`` trustworthy.
"""
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent
PRICES_CSV = ROOT / "data" / "prices_daily.csv"

HORIZONS = (5, 20, 60)  # trading days: about one week, one month, one quarter
TRADING_DAYS = 252
WARMUP = 252  # the longest feature window

FEATURES = [
    "ret_1", "ret_5", "ret_20", "ret_60",
    "vol_5", "vol_20", "vol_60", "vol_250", "vol_ewma",
    "down_vol_20", "spread", "spread_change_20", "from_high",
]
SEQUENCE_COLUMNS = ["ret_1", "abs_ret", "log_vol_20", "spread"]


def load_prices(path=PRICES_CSV):
    """Return positive WTI prices with Brent aligned to the same days.

    WTI settled at -$36.98 on 2020-04-20. A log return cannot cross zero, so
    that single day is removed and the return spans the gap around it.
    """
    frame = pd.read_csv(path, usecols=["date", "wti", "brent", "futures"], parse_dates=["date"]).sort_values("date")
    frame = frame.drop_duplicates("date").set_index("date")
    frame["brent"] = frame["brent"].ffill(limit=5)
    frame = frame[frame["wti"] > 0]
    return frame.dropna(subset=["wti", "brent"])


def realised_vol(returns, window):
    """Annualised root-mean-square return over the last ``window`` days."""
    return np.sqrt((returns ** 2).rolling(window).mean() * TRADING_DAYS)


def build_features(prices):
    data = prices.copy()
    log_price = np.log(data["wti"])
    returns = log_price.diff()

    data["ret_1"] = returns
    data["abs_ret"] = returns.abs()
    for window in (5, 20, 60):
        data[f"ret_{window}"] = log_price.diff(window)
    for window in (5, 20, 60, 250):
        data[f"vol_{window}"] = realised_vol(returns, window)
    data["vol_ewma"] = np.sqrt((returns ** 2).ewm(alpha=0.06).mean() * TRADING_DAYS)
    data["down_vol_20"] = realised_vol(returns.clip(upper=0), 20)
    data["log_vol_20"] = np.log(data["vol_20"])
    data["spread"] = (data["brent"] - data["wti"]) / data["wti"]
    data["spread_change_20"] = data["spread"].diff(20)
    data["from_high"] = log_price - log_price.rolling(TRADING_DAYS).max()
    data["vol_long_run"] = np.sqrt((returns ** 2).expanding(TRADING_DAYS).mean() * TRADING_DAYS)

    for horizon in HORIZONS:
        data[f"target_ret_{horizon}"] = log_price.shift(-horizon) - log_price
        future = (returns ** 2).rolling(horizon).mean().shift(-horizon) * TRADING_DAYS
        data[f"target_vol_{horizon}"] = np.sqrt(future.clip(lower=1e-6))
    return data.iloc[WARMUP:]
