"""Checks for the mistakes that make a backtest look better than it is."""
import json

import numpy as np
import pandas as pd
import pytest

from ml import backtest as bt
from ml import build_forecast, models, refresh, shocks
from ml.dataset import FEATURES, HORIZONS, SEQUENCE_COLUMNS, build_features, load_prices


@pytest.fixture(scope="module")
def prices():
    """Random prices with calm and wild periods. For tests only."""
    random = np.random.default_rng(3)
    days = pd.bdate_range("2000-01-03", periods=2600, name="date")
    volatility = 0.015 * np.exp(np.sin(np.arange(len(days)) / 90) / 2)
    wti = 50 * np.exp(np.cumsum(random.normal(0, volatility)))
    return pd.DataFrame({"wti": wti, "brent": wti * 1.04, "futures": wti}, index=days)


@pytest.fixture(scope="module")
def data(prices):
    return build_features(prices)


def test_features_never_use_later_prices(prices, data):
    cut = 1500
    changed = prices.copy()
    changed.iloc[cut + 1:] *= 3
    columns = [*FEATURES, *SEQUENCE_COLUMNS, "vol_long_run"]
    until = prices.index[cut]
    pd.testing.assert_frame_equal(build_features(changed).loc[:until, columns], data.loc[:until, columns])


def test_targets_describe_the_days_after(prices, data):
    row, horizon = data.index[100], 20
    start = prices.index.get_loc(row)
    expected = np.log(prices["wti"].iloc[start + horizon] / prices["wti"].iloc[start])
    assert data.loc[row, f"target_ret_{horizon}"] == pytest.approx(expected)
    assert data[f"target_ret_{horizon}"].iloc[-horizon:].isna().all()


def test_training_outcomes_are_known_before_the_test_year(data):
    for _, start, _ in bt.yearly_folds(data.index, 2004):
        for horizon in HORIZONS:
            last_training_row = bt.known_rows(start, horizon) - 1
            assert last_training_row + horizon < start


def test_calibration_ignores_errors_that_have_not_matured(data):
    sigma = data["vol_20"].to_numpy()
    before = bt.calibrated_quantiles(data, sigma, 20)
    changed = data.copy()
    cut = 1200
    changed.iloc[cut:, changed.columns.get_loc("target_ret_20")] = 9.0
    after = bt.calibrated_quantiles(changed, sigma, 20)
    np.testing.assert_allclose(after[:cut + 20], before[:cut + 20])


def test_quantiles_are_ordered_and_cover_about_80_percent(data):
    quantiles = bt.calibrated_quantiles(data, data["vol_20"].to_numpy(), 5)
    outcome = data["target_ret_5"].to_numpy()
    usable = np.isfinite(quantiles[:, 0]) & np.isfinite(outcome)
    assert (np.diff(quantiles[usable], axis=1) >= 0).all()
    assert 0.74 < bt.coverage(outcome[usable], quantiles[usable]) < 0.86


def test_garch_recovers_known_parameters():
    random = np.random.default_rng(5)
    omega, alpha, beta = 0.05, 0.09, 0.90
    level, returns = omega / (1 - alpha - beta), []
    for _ in range(8000):
        returns.append(np.sqrt(level) * random.normal())
        level = omega + alpha * returns[-1] ** 2 + beta * level
    _, found_alpha, found_beta = models.fit_garch(np.array(returns))
    assert found_alpha == pytest.approx(alpha, abs=0.03)
    assert found_beta == pytest.approx(beta, abs=0.04)


def test_sequences_end_on_the_row_they_describe(data):
    sequences = models.make_sequences(data)
    np.testing.assert_allclose(sequences[500, -1], data[SEQUENCE_COLUMNS].iloc[500].to_numpy(), rtol=1e-5)
    assert sequences.shape[1:] == (models.SEQUENCE_LENGTH, len(SEQUENCE_COLUMNS))


def test_better_than_needs_a_real_difference():
    random = np.random.default_rng(1)
    base = random.gamma(2, 1, 1500)
    assert bt.better_than(base * 0.8, base, 5) < 0.01
    assert bt.better_than(base + random.normal(0, 0.3, 1500), base, 5) > 0.05


def test_negative_price_day_is_removed(tmp_path):
    path = tmp_path / "prices.csv"
    path.write_text("date,wti,brent,futures\n2020-04-17,18.31,21.0,18.27\n2020-04-20,-36.98,17.36,-37.63\n2020-04-21,8.91,9.12,10.01\n")
    assert load_prices(path)["wti"].tolist() == [18.31, 8.91]


def test_shock_detector_finds_a_planted_jump(prices):
    planted = prices.copy()
    planted.iloc[2000:] *= 1.35
    found = shocks.detect_shocks(build_features(planted))
    assert planted.index[2000].strftime("%Y-%m-%d") in {item["date"] for item in found}


def test_a_spot_jump_without_futures_is_not_a_shock(prices):
    glitch = prices.copy()
    glitch.iloc[2000:, glitch.columns.get_loc("wti")] *= 1.35
    found = shocks.detect_shocks(build_features(glitch))
    assert glitch.index[2000].strftime("%Y-%m-%d") not in {item["date"] for item in found}


def test_past_forecasts_are_never_edited(prices, tmp_path):
    path = tmp_path / "log.json"
    issued = prices.index[-30].strftime("%Y-%m-%d")
    ranges = {str(h): {"prices": list(np.linspace(40, 60, len(bt.LEVELS)))} for h in HORIZONS}
    first = build_forecast.update_log(path, prices.iloc[:-29], issued, 50.0, ranges, "har")
    changed = {str(h): {"prices": list(np.linspace(1, 2, len(bt.LEVELS)))} for h in HORIZONS}
    build_forecast.update_log(path, prices, issued, 50.0, changed, "lstm")
    saved = json.loads(path.read_text())
    assert len(saved) == 1 and saved[0]["model"] == "har"
    for horizon, item in saved[0]["ranges"].items():
        assert item["low"] == first[0]["ranges"][horizon]["low"]
    assert saved[0]["ranges"]["5"]["actual"] == round(prices["wti"].iloc[-25], 2)
    assert saved[0]["ranges"]["60"]["actual"] is None


def test_refresh_refuses_bad_downloads(prices):
    refresh.check_prices(prices, prices.iloc[:-5])
    with pytest.raises(ValueError, match="before"):
        refresh.check_prices(prices.iloc[:-5], prices)
    with pytest.raises(ValueError, match="changed"):
        refresh.check_prices(prices * 2, prices)


def test_missing_days_are_filled_without_looking_ahead():
    days = pd.bdate_range("2003-03-03", periods=8)
    futures = pd.Series([30.0, 31, 32, 33, 34, 35, 36, 37], index=days)
    spot = (futures + 0.5).drop(days[3:5])
    spot.iloc[-1] = 60.0
    merged = refresh.merge_prices(spot, futures, futures)
    assert merged.loc[days[3:5], "wti"].tolist() == [33.5, 34.5]
    assert merged["filled"].tolist() == [0, 0, 0, 1, 1, 0, 0, 0]


def test_the_test_years_are_never_filled():
    days = pd.bdate_range("2018-01-01", periods=6)
    futures = pd.Series(60.0, index=days)
    assert len(refresh.merge_prices(futures.drop(days[2]), futures, futures)) == 5
