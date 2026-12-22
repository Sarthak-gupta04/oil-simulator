"""The competing models. Each one is fitted on past rows and predicts later rows.

Volatility models answer "how far could the price move?" and return an
annualised volatility for every horizon. Point models answer "which way, and
by how much?" and return a 20-day log return.
"""
import os

os.environ.setdefault("KERAS_BACKEND", "jax")

import numpy as np
from scipy.optimize import minimize
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import LinearRegression, Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from .dataset import FEATURES, HORIZONS, SEQUENCE_COLUMNS, TRADING_DAYS

POINT_HORIZON = 20
SEQUENCE_LENGTH = 60


# --- volatility models -----------------------------------------------------

def har(train, test, horizon):
    """HAR: regress future log volatility on volatility at four speeds."""
    columns = ["vol_5", "vol_20", "vol_60", "vol_250"]
    model = LinearRegression().fit(np.log(train[columns]), np.log(train[f"target_vol_{horizon}"]))
    return np.exp(model.predict(np.log(test[columns])))


def boosted_vol(train, test, horizon):
    model = HistGradientBoostingRegressor(
        max_depth=3, learning_rate=0.05, max_iter=150, min_samples_leaf=60, random_state=0)
    model.fit(train[FEATURES], np.log(train[f"target_vol_{horizon}"]))
    return np.exp(model.predict(test[FEATURES]))


def fit_garch(returns):
    """Fit GARCH(1,1) by maximum likelihood; returns are in percent."""
    squared = returns ** 2
    start = squared.mean()

    def variances(params):
        omega, alpha, beta = params
        out = np.empty(len(squared))
        level = start
        for index, value in enumerate(squared):
            out[index] = level
            level = omega + alpha * value + beta * level
        return out

    def loss(params):
        if params[1] + params[2] >= 0.999:
            return 1e10
        level = variances(params)
        return 0.5 * np.sum(np.log(level) + squared / level)

    result = minimize(loss, [start * 0.03, 0.08, 0.89], method="L-BFGS-B",
                      bounds=[(1e-6, None), (0.001, 0.5), (0.3, 0.998)],
                      options={"maxiter": 40})
    return result.x


def garch(train_returns, all_returns, horizon):
    """Average GARCH variance over the next ``horizon`` days, for every row."""
    omega, alpha, beta = fit_garch(train_returns * 100)
    persistence = alpha + beta
    long_run = omega / (1 - persistence)
    level = np.empty(len(all_returns))
    current = long_run
    for index, value in enumerate((all_returns * 100) ** 2):
        current = omega + alpha * value + beta * current
        level[index] = current
    decay = (1 - persistence ** horizon) / (horizon * (1 - persistence))
    return np.sqrt((long_run + (level - long_run) * decay) * TRADING_DAYS) / 100


# --- deep learning ---------------------------------------------------------

def make_sequences(data):
    """Stack the previous 60 days of each input into one array per row."""
    values = data[SEQUENCE_COLUMNS].to_numpy(dtype="float32")
    windows = np.lib.stride_tricks.sliding_window_view(values, SEQUENCE_LENGTH, axis=0)
    padded = np.full((len(values), SEQUENCE_LENGTH, values.shape[1]), np.nan, dtype="float32")
    padded[SEQUENCE_LENGTH - 1:] = windows.transpose(0, 2, 1)
    return padded


def lstm(sequences, targets, train_rows, test_rows, epochs=8, seed=0):
    """An LSTM reads 60 days and predicts three volatilities and one return.

    Inputs and outputs are scaled with training rows only.
    """
    import keras

    keras.utils.set_random_seed(seed)
    x_train, y_train = sequences[train_rows], targets[train_rows]
    x_mean, x_std = x_train.mean((0, 1)), x_train.std((0, 1)) + 1e-8
    y_mean, y_std = y_train.mean(0), y_train.std(0) + 1e-8

    network = keras.Sequential([
        keras.layers.Input((SEQUENCE_LENGTH, sequences.shape[2])),
        keras.layers.LSTM(24),
        keras.layers.Dropout(0.2),
        keras.layers.Dense(16, activation="relu"),
        keras.layers.Dense(targets.shape[1]),
    ])
    network.compile(optimizer=keras.optimizers.Adam(2e-3, clipnorm=1.0), loss="huber")
    network.fit((x_train - x_mean) / x_std, (y_train - y_mean) / y_std,
                epochs=epochs, batch_size=256, verbose=0)
    # One fixed batch size keeps JAX from recompiling for every fold.
    scaled = (sequences[test_rows] - x_mean) / x_std
    return network.predict(scaled, batch_size=256, verbose=0) * y_std + y_mean


# --- point models ----------------------------------------------------------

POINT_MODELS = {
    "ridge": lambda: make_pipeline(StandardScaler(), Ridge(alpha=50)),
    "forest": lambda: RandomForestRegressor(
        n_estimators=120, min_samples_leaf=40, max_features=0.5, n_jobs=1, random_state=0),
    "boosting": lambda: HistGradientBoostingRegressor(
        max_depth=3, learning_rate=0.05, max_iter=100, min_samples_leaf=60, random_state=0),
}


def point_forecast(name, train, test):
    model = POINT_MODELS[name]()
    model.fit(train[FEATURES], train[f"target_ret_{POINT_HORIZON}"])
    return model.predict(test[FEATURES])


def lstm_targets(data):
    columns = [np.log(data[f"target_vol_{horizon}"]) for horizon in HORIZONS]
    columns.append(data[f"target_ret_{POINT_HORIZON}"])
    return np.column_stack(columns).astype("float32")
