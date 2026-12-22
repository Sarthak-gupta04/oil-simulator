# Oil Market Simulator

**What really moves the price of oil?** Replay the 2026 Hormuz oil shock on a 3D globe, see a price forecast that was tested on years it never saw, and run your own supply and demand scenarios.

**Live site: [oil-simulator-mu.vercel.app](https://oil-simulator-mu.vercel.app)**

![Home page with the 3D globe and the Hormuz replay](docs/home.jpg)

## What you can do

| Page | What it answers |
| --- | --- |
| **Market** | What happened when the Strait of Hormuz closed? Guess the peak price, then see the real one. Build two scenarios and compare them |
| **Forecast** | How far could oil move in a week, a month or a quarter? See the odds for any price, and play against the model |
| **Shipping** | What if one of seven oil routes closes? Add detours and emergency stocks to soften the blow |
| **Demand** | Do electric cars outweigh planes and plastics? |
| **Map** | Where are 7,537 oil and gas fields, seven chokepoints and five Gulf hurricanes? |
| **Deep sea** | Does seabed mining bring up oil? (No. The page shows how the two are really linked) |

![Forecast page with the price range](docs/forecast.jpg)

## The forecast

Eight models competed to predict **how far** oil could move, from a plain average to an LSTM neural network. Tested on 2016–2026, after being trained only on earlier years (prices up to 15 December 2026):

| One-month forecast | Better than the baseline | Price landed in its 80% range | Real edge? |
| --- | --- | --- | --- |
| **HAR regression** (used on the site) | **+1.8%** | 80% | Yes |
| GARCH(1,1) | +1.5% | 80% | Yes |
| Blend of HAR, boosting and LSTM | +1.2% | 79% | Not proven |
| LSTM neural network | +0.6% | 79% | Not proven |
| Gradient boosting | +0.3% | 78% | Not proven |

The three simple averages scored between −0.7% and 0%. What the tests showed:

- **Simple won.** A four-input regression beat the neural network at every forecast length.
- **Nobody can name the price.** Four more models tried to predict the exact price. None beat "it stays the same", so the site publishes a range instead.
- **The ranges are honest on average, not every year.** The 80% range held 80% of the time overall, but only 70% in 2026, when the Strait of Hormuz closed.

### How it is tested

- **No peeking.** Models are retrained every year from 1995, using only days whose outcome was already known. Automated tests fail if a feature uses a later price.
- **Model picked before the exam.** The winner is chosen on 2005–2015. The scores on the site come from 2016 onwards.
- **Ranges that correct themselves.** Each forecast is widened or narrowed using the model's own earlier errors.
- **Luck check.** A Diebold–Mariano test asks if a gain could be chance.
- **Public record.** Every forecast is saved in [`ml/data/forecast_log.json`](ml/data/forecast_log.json) and never edited. The outcome is filled in once the date passes.

### What it cannot do

It sees only prices. It does not know about wars, sanctions or OPEC meetings until they move the market. Do not use it for trading.

## The $4 rule

The simulator adds a fixed amount to the oil price for each million barrels a day that go missing. The default is $4, because WTI rose about $36 while about 9.6 million barrels a day were missing from April to June 2026. It comes from one event, and other crises had very different reactions, so visitors can set it from $1 to $10.

## Built with

- **Website:** React 19, Vite, Three.js through `react-globe.gl`. Charts are hand-written SVG.
- **Models:** Python, scikit-learn, Keras on JAX, and a GARCH model written from scratch.
- **Data:** US Energy Information Administration, Global Energy Monitor, NOAA and others. See [docs/DATA.md](docs/DATA.md).

```
frontend/   the website; it needs no server
ml/         data refresh, models, backtest, tests
backend/    data importers and an optional FastAPI service
```

## Run it

```bash
cd frontend
npm ci
npm run dev
```

Tests:

```bash
cd frontend && npm run lint && npm test
pip install -r ml/requirements.txt && python -m pytest ml/tests
```

## Refresh the data and retrain

On GitHub, open **Actions → Refresh data and forecast → Run workflow**. It downloads the newest EIA data, retrains every model, runs the tests and commits the result. Running it on `main` also updates the live site.

The same steps on your own computer:

```bash
python -m ml.refresh
python -m ml.build_forecast
```

## Optional API

```bash
pip install -r backend/requirements.txt
cd backend && uvicorn main:app --reload
```

---

Built by [Sarthak Gupta](https://github.com/sarthak-gupta04).
