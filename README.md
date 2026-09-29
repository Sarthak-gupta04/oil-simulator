# Oil Market Simulator

A React/Vite dashboard backed by a small FastAPI service. The visible baseline uses dated observations, and the sliders show an explicitly illustrative scenario.

## Current data

| Measure | Free source | Snapshot date | Meaning |
| --- | --- | --- | --- |
| WTI and Brent spot prices | [EIA daily series](https://www.eia.gov/dnav/pet/hist/RWTCD.htm) | 2026-09-22 | USD per barrel; latest in the EIA release downloaded for this snapshot |
| U.S. weekly crude stocks, production, refinery inputs | [EIA Weekly Petroleum Status Report](https://www.eia.gov/petroleum/supply/weekly/) | Week ending 2026-09-18 | U.S. indicators, not world totals |
| World oil supply and consumption | [EIA STEO](https://www.eia.gov/outlooks/steo/) | 2026-08 | Historical estimate; forecast months excluded |
| International offshore rig activity | [Baker Hughes](https://rigcount.bakerhughes.com/) | 2026-08 | International reporting coverage, not every country |
| Reported crude production coverage | [JODI](https://www.jodidata.org/oil/database/data-downloads.aspx) | 2026-07 | Reporting countries only; not a world total |
| Extraction field map | [Global Energy Monitor GOGET](https://globalenergymonitor.org/projects/global-oil-gas-extraction-tracker/) | 2024-03 | 1,705 offshore extraction units, not individual drilling rigs |
| Maritime chokepoint transit | [EIA World Oil Transit Chokepoints](https://www.eia.gov/international/content/analysis/special_topics/World_Oil_Transit_Chokepoints/) | First half of 2025 | Petroleum liquids passing each route, not supply lost during an outage |
| Historical Gulf storm tracks | [NOAA HURDAT2](https://www.nhc.noaa.gov/data/) | Source file updated 2026-09-12 | Five recorded storm tracks, not an impact or price forecast |

The old Random Forest was trained on generated prices and rig counts, so its accuracy did not measure performance on the real market. The replacement shows the observed WTI price and applies an editable teaching assumption: **$2–$10/barrel for each 1 million barrels/day net demand change**. Two scenarios can be compared side by side. This coefficient is not fitted or a forecast. WTI is not directly translated into gasoline, plastics, or fertilizer prices because that would require separate observed data and models.

## Exploration tools

1. **Field timeline:** Search or click a map unit to see discovery, FID, and first production years reported by GEM. Its separate hypothetical supply ramp can be applied to scenario B. Expected milestones are labelled as expectations from the workbook's release date.
2. **Shipping routes:** Select one of seven chokepoints using EIA's first-half-2025 transit estimates. Choose a hypothetical delayed share, then separately choose how much oil is unavailable for scenario B. Routes overlap; transit is not automatically lost supply.
3. **Market replay:** Compare an illustrative scenario made from a past WTI observation with the observed price at least 30 calendar days later. This is for exploration, not backtested model accuracy.
4. **Storm replay:** Move through five NOAA HURDAT2 tracks on the globe. The count of fields within 250 km is geographic proximity, not measured damage or outages.
5. **Sensitivity:** Change the assumed price response; the $2–$10 scenario span is an assumption range, not a confidence interval.
6. **Sharing:** Copy a URL that restores the current settings or export a dated CSV with sources and results. The URL recalculates against the loaded market snapshot, which may change after a future refresh.

## Run locally

```powershell
cd backend
python -m venv venv
.\venv\Scripts\pip install -r requirements.txt
.\venv\Scripts\uvicorn main:app --reload
```

In another terminal:

```powershell
cd frontend
npm ci
npm run dev
```

The frontend ships the dated snapshot, so the price appears immediately even when the hosted API is cold. It fetches a newer API snapshot when available. Set `VITE_API_URL` at build time if the API is hosted at a different origin. The API allows the current Vercel site and local Vite server; other preview origins can be allowed with `CORS_ORIGIN_REGEX`.

## Refresh the data

1. Put the newest [EIA WTI XLS](https://www.eia.gov/dnav/pet/hist_xls/RWTCd.xls) and [Brent XLS](https://www.eia.gov/dnav/pet/hist_xls/RBRTEd.xls) into `backend/source_files/` as `wti_daily.xls` and `brent_daily.xls`.
2. Put the current EIA STEO base workbook there as `steo_latest.xlsx`, and the current Baker Hughes worldwide workbook as `baker_worldwide_latest.xlsx`.
3. Put the latest JODI annual primary CSV there as `jodi_primary_YYYY.csv`. Update `backend/source_manifest.json` to the exact STEO and Baker Hughes release URLs.
4. Download [EIA weekly commercial crude stocks JSON](https://ir.eia.gov/wpsr/psw00.json) as `eia_weekly_stocks.json` and [EIA weekly balance sheet CSV](https://ir.eia.gov/wpsr/table1.csv) as `eia_weekly_table1.csv`. Download both from the same release; the builder checks their week-ending dates match.
5. Install `backend/requirements-refresh.txt`, then run `python backend/build_snapshot.py` from the repository root. This updates both API and frontend copies, including up to five years of price history.
6. Rebuild and deploy both services. Check the dates on the dashboard before publishing.

Raw downloads are ignored by Git; the compact dated snapshots are committed. Data release delays vary by source. The application does not claim a continuous live feed.

GEM's March 2026 field workbook is offered through an official form requiring the downloader's name, email, organization, intended use, and licence acknowledgement. The repository retains the user-provided March 2024 workbook's field selection until a newer official workbook is supplied. To import a newer GEM workbook after obtaining it:

```powershell
python backend/import_gem.py path\to\GOGET.xlsx --vintage YYYY-MM
python backend/build_snapshot.py
```

The importer uses GEM's coordinates, names, operators, countries, reported statuses, fuel type, and available milestone years. It filters offshore coordinates using a land mask by default; `--all-locations` includes valid onshore coordinates. Use `--retain-selection` to enrich the currently mapped IDs without rerunning the land mask. It never invents water depth or production capacity. The 2026 release reformats IDs and changes some columns, so inspect and adapt the importer to its actual schema before replacing the 2024 map.

To rebuild the compact storm replay, download the current Atlantic HURDAT2 text file from NOAA and run:

```powershell
python backend/build_storm_replay.py path\to\hurdat2.txt
```

`frontend/src/data/chokepoints.json` records EIA's first-half-2025 table values. Update its period and seven volumes when EIA publishes a newer table; verify each value against the source before committing.

## Deployment

- Deploy `backend/` as a Python web service, running `uvicorn main:app --host 0.0.0.0 --port $PORT`.
- Deploy `frontend/` on Vercel using `npm run build` and `dist/` as the output directory. `frontend/vercel.json` supports direct refresh of `/explain`.
- Deploy the API before the frontend when the API schema changes. The bundled snapshot keeps the frontend usable during a backend cold start.
