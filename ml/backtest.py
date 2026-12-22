"""Purged walk-forward backtest.

For each year, models see only rows whose outcome was already known before
that year began (a "purge" of one horizon). Predicted ranges are then scaled
with each model's own earlier out-of-sample errors, never with in-sample fit.

Model choice uses 2005-2015. The numbers shown on the website come from 2016
onwards, which played no part in choosing the model.
"""
import os
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context

import numpy as np
import pandas as pd

from . import models
from .dataset import HORIZONS, TRADING_DAYS

LEVELS = np.array([0.01, 0.025, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5,
                   0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 0.975, 0.99])
VOL_MODELS = ["long_run", "last_20", "ewma", "garch", "har", "boosting", "lstm", "blend"]
BLEND_PARTS = ["har", "boosting", "lstm"]
BASELINE = "last_20"
MIN_TRAIN = 750
MIN_ERRORS = 250


def yearly_folds(index, first_year):
    """Yield (year, first row, last row + 1) for each test year."""
    years = index.year.to_numpy()
    for year in range(first_year, years[-1] + 1):
        rows = np.flatnonzero(years == year)
        if len(rows):
            yield year, rows[0], rows[-1] + 1


def known_rows(start, horizon):
    """Rows whose ``horizon``-day outcome is known strictly before ``start``."""
    return max(0, start - horizon)


def _fold(job):
    """Fit every model for one test year. Runs in its own process."""
    data, start, stop, neural = job
    test = data.iloc[start:stop]
    out = {}
    for horizon in HORIZONS:
        train = data.iloc[:known_rows(start, horizon)]
        out["har", horizon] = models.har(train, test, horizon)
        out["boosting", horizon] = models.boosted_vol(train, test, horizon)
        returns = data["ret_1"].to_numpy()
        out["garch", horizon] = models.garch(returns[:start], returns[:stop], horizon)[start:stop]

    train = data.iloc[:known_rows(start, models.POINT_HORIZON)]
    for name in models.POINT_MODELS:
        out["point", name] = models.point_forecast(name, train, test)

    if neural:
        sequences, targets = models.make_sequences(data), models.lstm_targets(data)
        rows = np.arange(models.SEQUENCE_LENGTH, known_rows(start, max(HORIZONS)))
        predicted = models.lstm(sequences, targets, rows, np.arange(start, stop))
        for column, horizon in enumerate(HORIZONS):
            out["lstm", horizon] = np.exp(predicted[:, column])
        out["point", "lstm"] = predicted[:, len(HORIZONS)]
    return start, stop, out


def walk_forward(data, first_year, workers=4, neural=True):
    """Return out-of-sample volatility and point forecasts for every model."""
    folds = [(s, e) for _, s, e in yearly_folds(data.index, first_year) if s >= MIN_TRAIN]
    vol = {(name, h): np.full(len(data), np.nan) for name in VOL_MODELS for h in HORIZONS}
    point = {name: np.full(len(data), np.nan) for name in [*models.POINT_MODELS, "lstm"]}

    jobs = [(data.iloc[:e], s, e, neural) for s, e in folds]
    # One thread per worker process: otherwise they fight over the same cores.
    os.environ.setdefault("OMP_NUM_THREADS", "1")
    with ProcessPoolExecutor(workers, mp_context=get_context("spawn")) as pool:
        for start, stop, out in pool.map(_fold, jobs):
            for (kind, key), values in out.items():
                (point[key] if kind == "point" else vol[kind, key])[start:stop] = values

    first = folds[0][0]
    for horizon in HORIZONS:
        for name, column in (("long_run", "vol_long_run"), ("last_20", "vol_20"), ("ewma", "vol_ewma")):
            vol[name, horizon][first:] = data[column].to_numpy()[first:]
        parts = [vol[name, horizon] for name in BLEND_PARTS if neural or name != "lstm"]
        vol["blend", horizon] = np.exp(np.mean(np.log(parts), axis=0))
    return vol, point


def calibrated_quantiles(data, sigma, horizon):
    """Turn a volatility into price-return quantiles using only past errors.

    Each month the scale is refreshed with the standardised errors that had
    already matured, so the ranges stay honest even if a model is biased.
    """
    outcome = data[f"target_ret_{horizon}"].to_numpy()
    width = sigma * np.sqrt(horizon / TRADING_DAYS)
    errors = outcome / width
    months = data.index.to_period("M")
    starts = np.flatnonzero(np.r_[True, months[1:] != months[:-1]])
    quantiles = np.full((len(data), len(LEVELS)), np.nan)
    for start, stop in zip(starts, np.r_[starts[1:], len(data)]):
        past = errors[:known_rows(start, horizon)]
        past = past[np.isfinite(past)]
        if len(past) >= MIN_ERRORS:
            quantiles[start:stop] = np.quantile(past, LEVELS) * width[start:stop, None]
    return quantiles


def latest_scale(data, sigma, horizon):
    """Standardised error quantiles available today, for the live forecast."""
    errors = data[f"target_ret_{horizon}"].to_numpy() / (sigma * np.sqrt(horizon / TRADING_DAYS))
    return np.quantile(errors[np.isfinite(errors)], LEVELS)


def pinball(outcome, quantiles):
    """Average pinball loss: rewards ranges that are both narrow and right."""
    gap = outcome[:, None] - quantiles
    return np.maximum(LEVELS * gap, (LEVELS - 1) * gap).mean(axis=1) * 2


def coverage(outcome, quantiles, low=0.1, high=0.9):
    lower = quantiles[:, np.flatnonzero(np.isclose(LEVELS, low))[0]]
    upper = quantiles[:, np.flatnonzero(np.isclose(LEVELS, high))[0]]
    return float(np.mean((outcome >= lower) & (outcome <= upper)))


def better_than(loss, baseline_loss, horizon):
    """Diebold-Mariano p-value that ``loss`` is lower than the baseline.

    Overlapping forecasts are correlated, so the variance uses Newey-West
    weights over one full horizon.
    """
    from scipy.stats import norm

    gap = baseline_loss - loss
    centred = gap - gap.mean()
    count = len(gap)
    variance = np.mean(centred ** 2)
    for lag in range(1, horizon + 1):
        variance += 2 * (1 - lag / (horizon + 1)) * np.mean(centred[lag:] * centred[:-lag])
    return float(norm.sf(gap.mean() / np.sqrt(max(variance, 1e-18) / count)))


def period_mask(data, start, end=None):
    mask = data.index >= pd.Timestamp(start)
    return mask if end is None else mask & (data.index < pd.Timestamp(end))


def score_ranges(data, quantiles_by_model, horizon, mask):
    outcome = data[f"target_ret_{horizon}"].to_numpy()
    usable = mask & np.isfinite(outcome)
    for quantiles in quantiles_by_model.values():
        usable &= np.isfinite(quantiles[:, 0])
    losses = {name: pinball(outcome[usable], q[usable]) for name, q in quantiles_by_model.items()}
    base = losses[BASELINE]
    rows = []
    for name, quantiles in quantiles_by_model.items():
        rows.append({
            "model": name,
            "loss": round(float(losses[name].mean() * 100), 4),
            "skill_pct": round(float(100 * (1 - losses[name].mean() / base.mean())), 1),
            "coverage_80_pct": round(100 * coverage(outcome[usable], quantiles[usable]), 1),
            "p_value": None if name == BASELINE else round(better_than(losses[name], base, horizon), 4),
        })
    return rows, int(usable.sum())


def score_points(data, point, mask):
    """Compare 20-day price forecasts with 'the price stays the same'."""
    horizon = models.POINT_HORIZON
    actual = data[f"target_ret_{horizon}"].to_numpy()
    price = data["wti"].to_numpy()
    usable = mask & np.isfinite(actual)
    for values in point.values():
        usable &= np.isfinite(values)
    final = price[usable] * np.exp(actual[usable])
    naive_error = np.abs(final - price[usable])
    rows = [{"model": "no_change", "mae_usd": round(float(naive_error.mean()), 2),
             "skill_pct": 0.0, "direction_pct": None, "p_value": None}]
    for name, values in point.items():
        error = np.abs(final - price[usable] * np.exp(values[usable]))
        rows.append({
            "model": name,
            "mae_usd": round(float(error.mean()), 2),
            "skill_pct": round(float(100 * (1 - error.mean() / naive_error.mean())), 1),
            "direction_pct": round(100 * float(np.mean(np.sign(values[usable]) == np.sign(actual[usable]))), 1),
            "p_value": round(better_than(error, naive_error, horizon), 4),
        })
    return rows, int(usable.sum())
