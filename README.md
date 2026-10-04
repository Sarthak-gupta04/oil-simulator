# Oil Market Simulator

A React/Vite dashboard with a dated, bundled market snapshot. The sliders show explicitly illustrative scenarios. The FastAPI service remains available for local data work but is not required to serve the website.

## Current data

| Measure | Free source | Snapshot date | Meaning |
| --- | --- | --- | --- |
| WTI and Brent spot prices | [EIA daily series](https://www.eia.gov/dnav/pet/hist/RWTCD.htm) | 2026-09-22 | USD per barrel; latest in the EIA release downloaded for this snapshot |
| U.S. weekly crude stocks, production, refinery inputs | [EIA Weekly Petroleum Status Report](https://www.eia.gov/petroleum/supply/weekly/) | Week ending 2026-09-18 | U.S. indicators, not world totals |
| World oil supply and consumption | [EIA STEO](https://www.eia.gov/outlooks/steo/) | 2026-08 | Historical estimate; forecast months excluded |
| International offshore rig activity | [Baker Hughes](https://rigcount.bakerhughes.com/) | 2026-08 | International reporting coverage, not every country |
| Reported crude production coverage | [JODI](https://www.jodidata.org/oil/database/data-downloads.aspx) | 2026-07 | Reporting countries only; not a world total |
| Extraction field map | [Global Energy Monitor GOGET](https://globalenergymonitor.org/projects/global-oil-gas-extraction-tracker/) | 2024-03 | 7,537 geocoded onshore and offshore extraction units, not individual drilling rigs |
| India well map | [VEDAS Energy Map of India](https://vedas.sac.gov.in/energymap/view/powergis.jsp), via [DataMeet release](https://github.com/ramSeraph/indian_power_infra/releases/tag/power-sources) | 2020 | 18,949 recorded oil and gas wells at 16,345 coordinates; activity and present rig location are not supplied |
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
7. **Deep-sea mineral mining:** `/seabed-mining` marks broad ISA mineral exploration regions in the Pacific, Indian, and Atlantic oceans, plus the Cook Islands nodule field in national waters. The points are approximate regional locators, not contract boundaries or mine coordinates, and the set is not exhaustive. A status timeline links exploration, environmental review, permitting, and operation claims to regulator evidence. The page uses a public company nodule-collection target for one proposed project as an optional scenario. Its pathway converts wet nodules to theoretical contained metals using the NORI-D 2025 resource's moisture and dry grades; it does not infer processing recovery, EV output, or oil displacement. Visitors can compare nickel-rich and LFP battery cathodes. An environmental panel changes with the mineral type. Mining permission and mineral output add **0 mb/d** of oil production and oil capacity. Any extra EV displacement is an independent user assumption, initially zero, and remains separate from chemistry choice. The old `/deepwater` URL redirects here.
8. **Future demand:** `/demand` tests illustrative changes to road fuels, oil-fired power, aviation, petrochemical feedstocks, and materials efficiency against the dated EIA world demand estimate. It can include the separate optional EV displacement assumption from the mining page. The combination is a teaching model, not a forecast; petrochemical feedstocks include NGLs.
9. **Shipping disruptions:** `/shipping` explores a 0–100% interruption to one route in 10% steps for 1–90 days. Alternative deliveries start after an assumed lag; extra producer deliveries cannot exceed the remaining interrupted transit. A separate demand reduction offsets the gap before finite-budget inventory is drawn, capped by its daily rate. The page shows average and cumulative delivery shortfall, positive unmet demand, day-by-day buffers, and a price response illustration using the mean net gap. The $2–$10 span is an assumption range, not confidence or a fitted forecast; gaps above 2 mb/d are flagged as large extrapolations. Suez uses the combined canal/SUMED corridor; Turkish transit is Dardanelles; Panama uses FY2025. Alternative markers are approximate locators and establish no spare capacity. Three cases can be compared independently, shared by URL, or exported as a daily CSV. No overlapping routes are added together. Local case storage is optional, and all inputs are bounded on restore.

The globe always shows global fields; the India wells checkbox adds well locations without hiding fields elsewhere. Wells at identical published coordinates share a marker whose tooltip shows the recorded count and names. The India layer loads only when selected so it does not delay the initial dashboard. Fields and wells use different units and source dates; neither is a complete live rig inventory. GEM's tracker also has inclusion thresholds, so smaller fields can be absent even from the full workbook.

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

The frontend ships the dated snapshot and runs on its own. The backend is optional for local development and data preparation.

## Refresh the data

1. Put the newest [EIA WTI XLS](https://www.eia.gov/dnav/pet/hist_xls/RWTCd.xls) and [Brent XLS](https://www.eia.gov/dnav/pet/hist_xls/RBRTEd.xls) into `backend/source_files/` as `wti_daily.xls` and `brent_daily.xls`.
2. Put the current EIA STEO base workbook there as `steo_latest.xlsx`, and the current Baker Hughes worldwide workbook as `baker_worldwide_latest.xlsx`.
3. Put the latest JODI annual primary CSV there as `jodi_primary_YYYY.csv`. Update `backend/source_manifest.json` to the exact STEO and Baker Hughes release URLs.
4. Download [EIA weekly commercial crude stocks JSON](https://ir.eia.gov/wpsr/psw00.json) as `eia_weekly_stocks.json` and [EIA weekly balance sheet CSV](https://ir.eia.gov/wpsr/table1.csv) as `eia_weekly_table1.csv`. Download both from the same release; the builder checks their week-ending dates match.
5. Install `backend/requirements-refresh.txt`, then run `python backend/build_snapshot.py` from the repository root. This updates both API and frontend copies, including up to five years of price history.
6. Rebuild and deploy the frontend. Check the dates on the dashboard before publishing.

Raw downloads are ignored by Git; the compact dated snapshots are committed. Data release delays vary by source. The application does not claim a continuous live feed.

GEM's March 2026 field workbook is offered through an official form requiring the downloader's name, email, organization, intended use, and licence acknowledgement. The repository uses all geocoded units from the user-provided March 2024 workbook until a newer official workbook is supplied. To import a newer GEM workbook after obtaining it:

```powershell
python backend/import_gem.py path\to\GOGET.xlsx --vintage YYYY-MM --all-locations
python backend/build_snapshot.py
```

The importer uses GEM's coordinates, names, operators, countries, reported statuses, fuel type, and available milestone years. Use `--all-locations` to keep the current onshore and offshore coverage. It never invents water depth or production capacity. The 2026 release reformats IDs and changes some columns, so inspect and adapt the importer to its actual schema before replacing the 2024 map.

To rebuild the separate India well layer, download `Vedas_Oil_Wells.geojsonl.7z` from the [DataMeet power sources release](https://github.com/ramSeraph/indian_power_infra/releases/tag/power-sources), extract the GeoJSONL file, then run:

```powershell
python backend/import_india_wells.py path\to\Vedas_Oil_Wells.geojsonl
```

The importer retains published coordinates, names, and operators, and groups wells recorded at identical coordinates. The source map dates this layer to 2020. It does not report whether a well or rig is currently active.

To rebuild the compact storm replay, download the current Atlantic HURDAT2 text file from NOAA and run:

```powershell
python backend/build_storm_replay.py path\to\hurdat2.txt
```

The deep-sea mineral page uses broad regional positions from [ISA exploration-contract descriptions](https://isa.org.jm/exploration-contracts/) and the [Cook Islands licensing register](https://www.sbma.gov.ck/register-of-titles). It does not copy official map boundaries. The [company's Q2 2026 update](https://investors.metals.co/news-releases/news-release-details/tmc-provides-second-quarter-2026-corporate-update) describes the proposed 3.0 million wet tonne/year nodule collection system, subject to approval. [NOAA](https://repository.library.noaa.gov/view/noaa/69973/noaa_69973_DS1.pdf) documents environmental uncertainties; [IEA](https://www.iea.org/reports/global-ev-outlook-2026/electric-vehicle-batteries) documents EV battery chemistry alternatives.

For the NORI-D teaching calculation, the [2025 company technical report](https://metals.co/wp-content/uploads/2025/08/0225054-TRS-PFS-for-NORI-Area-D_31-July-2025_FOR-FILING.pdf) reports 28% moisture and dry resource grades of 1.40% nickel, 0.14% cobalt, 1.14% copper, and 31.15% manganese. The page multiplies wet output by 72% dry mass and then each dry grade. At the proposed 3.0 million wet tonne/year nameplate, that is **30.24 kt Ni, 3.024 kt Co, 24.624 kt Cu, and 672.84 kt Mn contained per year** as an illustration. These are not recovered or battery-grade production. The 2025 grades and 2026 company nameplate are different evidence types and neither proves future output. The oil price number remains the site's separate EIA-observation-plus-user-sensitivity illustration.

For scale only, the pathway compares its contained nickel and cobalt with USGS estimates of [3.9 million tonnes of 2025 world nickel mine production](https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-nickel.pdf) and [310,000 tonnes of 2025 world cobalt mine production](https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-cobalt.pdf). The comparison does not claim recoverable output or an addition to world supply.

`frontend/src/data/chokepoints.json` records EIA's first-half-2025 table values. Update its period and seven volumes when EIA publishes a newer table; verify each value against the source before committing.

## Deployment

- Deploy `frontend/` on Vercel using `npm run build` and `dist/` as the output directory. `frontend/vercel.json` supports direct refresh of the site routes.
- The backend is optional. It is not used by the deployed frontend, which displays the dated snapshot committed in `frontend/src/data/market_snapshot.json`.
