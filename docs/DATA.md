# Data notes

Every number on the site shows its own date. Data is refreshed in batches, not live.

| Measure | Source | Meaning |
| --- | --- | --- |
| WTI and Brent spot prices | [EIA daily series](https://www.eia.gov/dnav/pet/hist/RWTCD.htm) | US dollars per barrel. WTI starts in 1986, Brent in 1987. The WTI file skips 735 trading days before 2016, so those are filled from [EIA futures prices](https://www.eia.gov/dnav/pet/hist/RCLC1D.htm) and marked `filled` in `ml/data/prices_daily.csv` |
| Oil through Hormuz, by quarter | [EIA, Today in Energy](https://www.eia.gov/todayinenergy/detail.php?id=68485) | Average flow in million barrels a day |
| Lost Middle East production, April to June 2026 | EIA STEO: [July](https://www.eia.gov/outlooks/steo/archives/jul26.pdf), [August](https://www.eia.gov/outlooks/steo/archives/aug26.pdf), [December](https://www.eia.gov/outlooks/steo/archives/dec26.pdf) | Latest estimate for each month: 10.4, 10.9 and 7.5 million barrels a day. EIA warns that ship tracking near Hormuz has been unreliable |
| Earlier supply shocks | EIA, Today in Energy: [Kuwait 1990](https://www.eia.gov/todayinenergy/detail.php?id=730), [Abqaiq 2019](https://www.eia.gov/todayinenergy/detail.php?id=41513) | Peak production loss: 4.3 and 5.7 million barrels a day |
| Names of the price shocks | One source per event in [`ml/data/events.json`](../ml/data/events.json) | Added after the detector found the days. Eight of the 32 days could not be tied to one event and stay unnamed |
| US weekly stocks, production, refinery inputs | [EIA Weekly Petroleum Status Report](https://www.eia.gov/petroleum/supply/weekly/) | US figures, not world totals |
| World oil supply and use | [EIA STEO](https://www.eia.gov/outlooks/steo/) | Latest historical month. Forecast months are left out |
| Shipping chokepoints | [EIA World Oil Transit Chokepoints](https://www.eia.gov/international/content/analysis/special_topics/World_Oil_Transit_Chokepoints/) | First half of 2025; Panama uses fiscal year 2025. One cargo can use several routes, so totals must not be added |
| Oil and gas fields | [Global Energy Monitor](https://globalenergymonitor.org/projects/global-oil-gas-extraction-tracker/) | 7,537 extraction sites (March 2024 release), not drilling rigs. Small fields may be missing |
| India wells | [VEDAS](https://vedas.sac.gov.in/energymap/view/powergis.jsp), via [DataMeet](https://github.com/ramSeraph/indian_power_infra/releases/tag/power-sources) | 18,949 wells at 16,345 places (2020). Current activity is not known |
| Gulf storm tracks | [NOAA HURDAT2](https://www.nhc.noaa.gov/data/) | Five recorded storms. Fields within 250 km were near the storm, not necessarily damaged |
| Deep-sea regions | [ISA exploration contracts](https://isa.org.jm/exploration-contracts/), [Cook Islands register](https://www.sbma.gov.ck/register-of-titles) | Rough centres of large areas, not contract borders |

## Seabed mining figures

The mining example uses one planned project, NORI-D in the Pacific.

- Target: [3.0 million wet tonnes of nodules a year](https://investors.metals.co/news-releases/news-release-details/tmc-provides-second-quarter-2026-corporate-update), if approved.
- Metal content: [28% moisture; 1.40% nickel, 0.14% cobalt, 1.14% copper and 31.15% manganese when dry](https://metals.co/wp-content/uploads/2025/08/0225054-TRS-PFS-for-NORI-Area-D_31-July-2025_FOR-FILING.pdf).
- Result: 30.24 kt nickel, 3.02 kt cobalt, 24.62 kt copper and 672.84 kt manganese a year, before processing losses.
- Scale: compared with 2025 world mine output of [3.9 million tonnes of nickel](https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-nickel.pdf) and [310,000 tonnes of cobalt](https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-cobalt.pdf).
- Environment: [NOAA review](https://repository.library.noaa.gov/view/noaa/69973/noaa_69973_DS1.pdf). Batteries: [IEA Global EV Outlook 2026](https://www.iea.org/reports/global-ev-outlook-2026/electric-vehicle-batteries).

Mining adds no oil to the market. The effect of extra electric cars on oil use is the visitor's own guess and starts at zero.

## Updates that need a file added by hand

The refresh button covers prices, weekly numbers and the EIA monthly outlook. The rest changes rarely.

**Rig counts and JODI output.** Put the Baker Hughes workbook in `backend/source_files/` as `baker_worldwide_latest.xlsx` and the JODI file as `jodi_primary_YYYY.csv`, next to the files that `python -m ml.refresh` downloads. Update `backend/source_manifest.json`, then run:

```bash
pip install -r backend/requirements-refresh.txt
python backend/build_snapshot.py
```

**Field map.** Newer releases need a [form on Global Energy Monitor's site](https://globalenergymonitor.org/projects/global-oil-gas-extraction-tracker/). The 2026 file has different columns, so check the importer against it first.

```bash
python backend/import_gem.py path/to/GOGET.xlsx --vintage YYYY-MM --all-locations
```

This also writes `fields_lite.json`, a smaller copy that keeps the home page fast.

**India wells and storms.**

```bash
python backend/import_india_wells.py path/to/Vedas_Oil_Wells.geojsonl
python backend/build_storm_replay.py path/to/hurdat2.txt
```

**Chokepoints.** Edit `frontend/src/data/chokepoints.json` by hand when EIA publishes a new table.
