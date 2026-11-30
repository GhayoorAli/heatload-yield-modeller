# Heatload Yield Modeller

Hourly heat load, heat pump Jahresarbeitszahl (JAZ) and PV self-consumption for 40 sample office buildings in 8 German cities. It simulates one weather year (8,760 h) per building and validates against 3 published reference buildings with a ±6 % limit. Results can be sent with one click to Project 1, the [Retrofit IRR Checker](../retrofit-irr-checker), as a ready-to-evaluate business case.

> **Validation status:** RB1 (heat load) **0.0 %** ✓, RB2 (heat pump JAZ) **+1.2 %** ✓, RB3 (PV yield) **+3.1 %** ✓.
> RB2's flow temperature is partly digitised from a published plot (disclosed; see [docs/FINAL_REPORT.md](docs/FINAL_REPORT.md#rb2-resolution)).

## Quick start

```bash
cd ~/Developer/Projects/heatload-yield-modeller
pnpm install
pnpm db:seed            # load data/processed into the database (PGlite by default, idempotent)
pnpm dev                # http://localhost:3001
```

The processed data is committed, so the Python pipeline is only needed to reproduce it (see below).

| Command | What it does |
|---|---|
| `pnpm dev` | Dev server on http://localhost:3001 |
| `pnpm db:seed` | Loads `data/processed/*.csv` and `data/references/*.json` (PGlite in `.data/pglite`, or `DATABASE_URL`) |
| `pnpm check` | Type check, lint, unit and integration tests |
| `pnpm test:coverage` | Tests with coverage (≥ 90 % lines enforced for `src/domain`) |
| `pnpm test:e2e` | Playwright on a production build, port 3201 (stop `pnpm dev` first) |
| `pnpm validate` | Runs the 3 reference buildings from the command line; exit 1 if any is above 6 % |
| `pnpm db:generate` | Generates a SQL migration after a schema change |

### Real PostgreSQL 16

```bash
docker compose up -d --wait postgres
DATABASE_URL=postgres://heatload:heatload@localhost:5441/heatload pnpm db:seed
DATABASE_URL=postgres://heatload:heatload@localhost:5441/heatload pnpm dev
```

Copy `.env.example` to `.env.local` for `DATABASE_URL`, `API_TOKEN`, `IRR_CHECKER_URL` (default `http://localhost:3000`) and `IRR_CHECKER_API_TOKEN`.

## Architecture

The structure follows Project 1:
- a pure, framework-free engine;
- a thin server layer;
- thin route handlers;
- the UI on top.

The engine also runs in the browser, so changing an assumption on a building page re-simulates all 8,760 hours instantly.

```
pipeline/            Python 3.12 (uv): fetch_pvgis.py, build_profiles.py, generate_buildings.py,
                     fetch_references.py, tests/ (pytest)
data/raw/pvgis/      cached PVGIS responses (gzipped JSON, committed)
data/processed/      cities.csv, weather_hourly.csv, profiles.csv, buildings.csv
data/references/     rb1–rb3 JSON (source, citation, documented inputs) + reference weather CSVs
src/domain/          PURE engine: assumptions (registry), building, heatLoad, heatPump, solar, pv,
                     battery, simulate, co2, waves, crossCheck, validation, irrCheckerMapping, formulas
src/server/          db (schema, connect, client), data loaders, repositories, services, http helpers,
                     Project 1 client
src/app/             pages (/, /buildings/[id], /compare, /validation, /methodology), server actions, /api
src/components/      UI and charts (Recharts; canvas carpet plot)
src/lib/             formatting and chart-data helpers (never in "use client" files)
drizzle/             SQL migrations
scripts/             seed.ts, validate.ts
tests/integration/   PGlite + real migrations, route handlers with Request objects, Project 1 stub
e2e/                 Playwright
```

### Rules the code follows

- **The engine is pure.** No I/O, no clock, no randomness; the same input always gives the same output.
- **Every parameter is defined once** in `src/domain/assumptions.ts`, with unit, range, default and source. That single registry drives:
  - the Zod schema;
  - the assumptions panel;
  - the methodology page.
- **Every formula is listed** in `src/domain/formulas.ts`. Unit tests are named `formula: <key>`, so tests per formula can be counted.
- **Validation happens at the edges.** Stored JSON (buildings, assumptions, references) is re-validated on read.
- **Errors map to HTTP status in one helper** (`src/server/http.ts`):
  - 400 with Zod field paths;
  - 401 for a wrong token;
  - 404 for unknown or malformed ids;
  - 502 when Project 1 is unreachable.

## What you can do with it

- **Portfolio (`/`).** KPI tiles, 40 sample buildings with filter, sort and compare, wave counts, a notes column with plausibility findings, and **Export CSV**.
- **Add building (`/buildings/new`).** Enter a building of your own in one of the 8 cities. Only name, city, construction period, floor area and floors are required; geometry, U-values, ventilation, heating and demand are pre-filled with the typical values of the construction period and stay editable. Own buildings are marked "Own", are simulated, compared, exported and sent to Project 1 like the samples, and can be deleted. The 40 sample buildings cannot be deleted, and `pnpm db:seed` leaves own buildings alone.
- **Portfolio settings.** Set the bivalence point, battery size and wave thresholds once for all buildings; the portfolio is re-simulated on save.
- **Building (`/buildings/[id]`).** Every assumption is editable and re-simulates in the browser. The page shows:
  - plausibility findings (for example "design supply temperature above the heat pump limit");
  - the sizing trade-off: heat pump size and coverage over the bivalence point, with a one-click suggestion for the smallest unit that still covers 90 %;
  - load duration curve, heating curve and COP, carpet plot, winter and summer weeks, monthly balance;
  - **Send to IRR Checker**.
- **Validation (`/validation`)** and **Methodology (`/methodology`)**.

## REST API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/buildings` | Portfolio with annual KPIs and plausibility findings |
| POST | `/api/buildings` | Adds an own building (201). Body: `name`, `cityId`, `constructionBand`, `bgfM2`, `floors`; optional `aspectRatio`, `roofAreaM2`, `windowRatio`, `uWall`, `uRoof`, `uWindow`, `uFloor`, `airChange`, `heatRecovery`, `boilerEfficiency`, `designSupplyTempC`, `electricityKwhA`, `dhwKwhA`. Bearer token when `API_TOKEN` is set |
| DELETE | `/api/buildings/:id` | Deletes an own building (204); 403 for a sample building. Bearer token when `API_TOKEN` is set |
| GET | `/api/buildings/export` | Portfolio KPIs as a CSV download (one row per building) |
| GET | `/api/buildings/:id` | Building facts and effective assumptions |
| GET | `/api/buildings/:id/simulation` | Annual and monthly results; `?hourly=1` adds the 8,760-hour series |
| PUT | `/api/buildings/:id/assumptions` | Body `{ "assumptions": { … } }`. Saves validated overrides; needs `Authorization: Bearer $API_TOKEN` when `API_TOKEN` is set |
| GET | `/api/assumptions` | Portfolio-wide overrides and the effective defaults |
| PUT | `/api/assumptions` | Body `{ "assumptions": { … } }`. Replaces the portfolio-wide overrides (sizing rule, battery, wave thresholds); a building's own override still wins. Bearer token when `API_TOKEN` is set |
| GET | `/api/validation` | Reference results evaluated with the current engine, plus the last stored run |
| POST | `/api/buildings/:id/send-to-irr-checker` | Creates a Project 1 scenario and returns its URL (201). Bearer token when `API_TOKEN` is set |
| GET | `/api/health` | Database health |

## Integration with Project 1

"Send to IRR Checker" takes a building's current saved simulation and does four things:
1. Maps the simulation to Project 1's sizing fields, with ranges copied from its `src/domain/inputs.ts`.
2. Validates those fields locally.
3. Merges them over Project 1's defaults.
4. POSTs to `{IRR_CHECKER_URL}/api/scenarios`.

| Project 1 field | Value from the simulation |
|---|---|
| `pvKwp` | Installed PV capacity |
| `pvSpecificYield` | Annual AC yield ÷ kWp |
| `pvSelfConsumptionRatio` | Self-consumption ratio including battery |
| `batteryKwh` | Battery capacity |
| `heatDemandKwh` | Annual heat demand including DHW |
| `heatPumpKw` | P_rated (thermal, at A7) |
| `heatPumpCoverage` | Coverage share |
| `seasonalCop` | JAZ |
| `hpPvShare` | PV to heat pump ÷ heat pump electricity |
| `buildingElectricityKwh` | Building electricity without the heat pump |
| `boilerEfficiency` | Existing boiler efficiency |

The client calls Project 1's `GET /api/defaults` on every send. If a Project 1 version without that endpoint answers 404, the client uses a snapshot of its defaults (`src/server/irrDefaultsSnapshot.ts`, commit 301a406) and says so in the UI. Checked against the real Project 1 on 25 Nov 2026: scenario created from the endpoint's defaults and evaluated there.

## Calculation model

Time step Δt = 1 h, so kW in one hour equals kWh. The full list with sources is on `/methodology` and in the tables below, which are generated from the two registries.

### Formulas

#### Envelope and design heat load (simplified DIN EN 12831-1)

| Quantity | Rule | Unit | Code |
|---|---|---|---|
| Geometry | footprint = BGF ÷ floors; L ÷ W = aspect ratio; facade = 2(L + W) · floors · 3.5 m; windows = window ratio · facade; V = BGF · 3.0 m | m², m³ | `building.ts geometry` |
| Transmission coefficient H_T | Σ U_i · A_i · f_i + ΔU_WB · A_envelope (f = 1 against outdoor air, f_ground for the ground floor) | W/K | `heatLoad.ts transmissionCoefficient` |
| Effective air change n_eff | n · (1 − η_HR) | 1/h | `heatLoad.ts effectiveAirChange` |
| Ventilation coefficient H_V | 0.34 Wh/(m³K) · n_eff · V | W/K | `heatLoad.ts ventilationCoefficient` |
| Design heat load Φ_HL | (H_T + H_V) · (θ_int − θ_e,design) ÷ 1000 | kW | `heatLoad.ts designHeatLoadKw` |

#### Hourly heat demand

| Quantity | Rule | Unit | Code |
|---|---|---|---|
| Heating limit θ_limit | linear from the oldest band's limit (15 °C) to the newest band's limit (12 °C) | °C | `heatLoad.ts heatingLimitC` |
| Space heating Φ_SH(t) | (H_T + H_V) · max(0, θ_limit − θ_e(t)) ÷ 1000 · setback(t) | kW | `heatLoad.ts spaceHeatKw, setbackMultiplier` |
| Domestic hot water Φ_DHW(t) | dhw_kwh_a · shape_dhw(t) | kW | `heatLoad.ts dhwKw` |
| Total heat Φ(t) and Q_heat | Φ(t) = Φ_SH(t) + Φ_DHW(t); Q_heat = Σ Φ(t) · 1 h | kWh | `simulate.ts` |

#### Air-water heat pump, bivalent parallel

| Quantity | Rule | Unit | Code |
|---|---|---|---|
| Heating curve T_flow(θ_e) | linear from T_flow,design at θ_e,design to T_flow,min at θ_limit, clamped outside; DHW at 55 °C | °C | `heatPump.ts heatingCurveC` |
| COP(t) | η_C · T_sink[K] ÷ (T_sink − T_source), clamped to [1, 7] | – | `heatPump.ts cop` |
| Carnot efficiency η_C | mean over datasheet points of COP · (T_sink − T_source) ÷ T_sink[K] | – | `heatPump.ts calibrateCarnotEfficiency` |
| Available capacity P_HP(θ_e) | P_rated · (1 + k · (θ_e − 7)), ≥ 0 | kW | `heatPump.ts availableCapacityKw` |
| Sizing P_rated | P_rated such that P_HP(θ_biv) = Φ_SH(θ_biv) | kW | `heatPump.ts ratedCapacityKw` |
| Bivalent dispatch per hour | Q_HP = T_flow ≤ T_max ? min(Φ_SH, P_HP) : 0, then DHW with the remaining capacity; Q_boiler = Φ − Q_HP | kWh | `heatPump.ts dispatchHour` |
| Heat pump electricity W_el(t) | Q_HP,SH ÷ COP(T_flow) + Q_HP,DHW ÷ COP(55 °C) | kWh | `heatPump.ts dispatchHour` |
| Coverage share | Σ Q_HP ÷ Σ Φ | % | `heatPump.ts coverageShare` |
| Jahresarbeitszahl (JAZ) | Σ Q_HP ÷ Σ W_el (compressor only, no auxiliary or pump energy) | – | `heatPump.ts seasonalPerformanceFactor` |
| Boiler gas | Σ Q_boiler ÷ η_boiler | kWh | `heatPump.ts boilerGasKwh` |

#### Photovoltaics

| Quantity | Rule | Unit | Code |
|---|---|---|---|
| Installed PV capacity | roof area · usable share · power density; 50 % east (−90°), 50 % west (+90°), 10° tilt | kWp | `pv.ts installedCapacityKwp` |
| Sun position and incidence | Spencer (1971) declination and equation of time; cos θ = cos Z cos β + sin Z sin β cos(γ_sun − γ_plane) | ° | `solar.ts sunPosition, cosIncidence` |
| Reflection losses (IAM) | G_eff = G_b · (1 − e^(−cos θ ÷ a_r)) ÷ (1 − e^(−1 ÷ a_r)) + G_d · F_d(β) + G_r · F_r(β) (Martin & Ruiz 2001) | W/m² | `pv.ts effectiveIrradiance` |
| Module temperature | θ_e + G_eff ÷ (U0 + U1 · wind) (Faiman 2008) | °C | `pv.ts moduleTempC` |
| DC power | kWp · G' · (1 + k1 ln G' + k2 ln²G' + T'(k3 + k4 ln G' + k5 ln²G') + k6 T'²), G' = G_eff ÷ 1000, T' = T_m − 25 (Huld 2011, c-Si) | kW | `pv.ts dcPowerKw, relativePower` |
| AC power | DC · (1 − system losses) | kW | `pv.ts acPowerKw` |
| Specific yield | annual AC yield ÷ kWp | kWh/kWp | `pv.ts specificYield` |

#### Electricity balance, battery, self-consumption

| Quantity | Rule | Unit | Code |
|---|---|---|---|
| Electric load L(t) | building electricity · G1(t) + W_el(t) | kWh | `simulate.ts` |
| Battery dispatch (greedy) | D = min(PV, L); surplus charges (C-rate, √η_rt), rest exported; deficit discharges down to SOC_min, rest imported; start at SOC_min | kWh | `battery.ts dispatchBatteryHour` |
| Self-consumption ratio | (Σ D + Σ discharge) ÷ Σ PV | % | `battery.ts selfConsumptionRatio` |
| Autarky | (Σ D + Σ discharge) ÷ Σ L | % | `battery.ts autarky` |
| PV share of heat pump | self-used PV allocated pro rata W_el(t) ÷ L(t); hpPvShare = Σ PV_to_HP ÷ Σ W_el | % | `battery.ts pvToHeatPumpKwh` |

#### CO₂ and rollout waves

| Quantity | Rule | Unit | Code |
|---|---|---|---|
| CO₂ before | Q_heat ÷ η_boiler · EF_gas + E_building · EF_grid | t/a | `co2.ts co2BeforeT` |
| CO₂ after | gas_boiler · EF_gas + grid_import · EF_grid | t/a | `co2.ts co2AfterT` |
| CO₂ reduction | 1 − after ÷ before | % | `co2.ts co2Reduction` |
| Rollout wave | Welle 1 if coverage ≥ 85 %, JAZ ≥ 2.8 and CO₂ reduction ≥ 50 %; Welle 2 if JAZ ≥ 2.5; otherwise Prüfen | – | `waves.ts assignWave` |

### Parameters (defaults)

| Parameter | Default | Range | Unit | Source |
|---|---|---|---|---|
| Indoor design temperature θ_int (`indoorTempC`) | 20 | 15 … 24 | °C | DIN EN 12831-1, offices |
| Thermal bridge surcharge ΔU_WB (`thermalBridgeU`) | 0.05 | 0 … 0.15 | W/m²K | DIN V 4108-6 / GEG, flat rate with Beiblatt 2 details |
| Ground floor temperature reduction f_ground (`groundFactor`) | 0.5 | 0.2 … 1 | factor | Build brief 7.1; simplified DIN EN 12831-1 ground correction |
| Heating limit, oldest band (`heatingLimitOldC`) | 15 | 8 … 20 | °C | VDI 3807 / BDEW heating-limit practice; models internal and solar gains |
| Heating limit, newest band (`heatingLimitNewC`) | 12 | 8 … 20 | °C | VDI 3807 / BDEW heating-limit practice; models internal and solar gains |
| Night and weekend setback (`setbackReduction`) | 0 | 0 … 0.5 | ratio | Optional; reduces space heat outside office hours (Mon–Fri 07–18 local) |
| Bivalence point θ_biv (`bivalencePointC`) | -5 | -15 … 5 | °C | Build brief 7.3; re-green bivalent parallel operation |
| Minimum supply temperature (at heating limit) (`flowTempMinC`) | 30 | 20 … 45 | °C | Build brief 7.3 |
| Domestic hot water temperature (`dhwTempC`) | 55 | 45 … 65 | °C | DVGW W 551 practice (≥ 55 °C at the outlet) |
| Maximum heat pump supply temperature (`maxSupplyTempC`) | 65 | 50 … 80 | °C | Typical propane (R290) air-water units |
| Carnot efficiency η_C (`carnotEfficiency`) | 0.43 | 0.25 … 0.65 | factor | Calibrated: mean over 20 EN 14511 points (A7/W35, A2/W35, A−7/W35, A−7/W55; sizes 04–13) of the R290 Viessmann Vitocal 250-A datasheet 6195458 (7/2023) = 0.4296 |
| Capacity slope k (`capacitySlope`) | 0.025 | 0 … 0.05 | 1/K | Build brief 7.3; air-water datasheet capacity curves |
| Usable roof share (`pvUsableRoofShare`) | 0.6 | 0 … 1 | ratio | Build brief 7.4; setbacks, skylights, plant |
| Power density, east-west ballasted (`pvPowerDensity`) | 0.12 | 0.05 … 0.25 | kWp/m² | Build brief 7.4 |
| Module heat loss U0 (Faiman) (`faimanU0`) | 26.9 | 10 … 40 | W/m²K | PVGIS free-standing c-Si (Faiman 2008) |
| Module heat loss U1 per m/s wind (Faiman) (`faimanU1`) | 6.2 | 0 … 15 | Ws/m³K | PVGIS free-standing c-Si (Faiman 2008) |
| Angular loss coefficient a_r (`iamAr`) | 0.16 | 0.05 … 0.3 | factor | Martin & Ruiz (2001), glass-covered c-Si modules |
| System losses (`systemLosses`) | 0.14 | 0 … 0.4 | ratio | PVGIS default loss=14 |
| Battery size per kWp PV (`batteryKwhPerKwp`) | 0.5 | 0 … 3 | kWh/kWp | Commercial sizing practice; 0 disables the battery |
| C-rate (`batteryCRate`) | 0.5 | 0.1 … 2 | 1/h | Build brief 7.5 |
| Round-trip efficiency η_rt (`batteryRoundTripEfficiency`) | 0.92 | 0.7 … 1 | ratio | Build brief 7.5; LFP datasheets |
| Minimum state of charge (`batteryMinSoc`) | 0.1 | 0 … 0.5 | ratio | Build brief 7.5 |
| Gas emission factor (`gasEmissionFactor`) | 0.201 | 0 … 1 | t/MWh | UBA CO₂ emission factors (natural gas, 201 g/kWh); Project 1 default |
| Grid electricity emission factor (`gridEmissionFactor`) | 0.38 | 0 … 1.5 | t/MWh | UBA German electricity mix; Project 1 default |
| Welle 1: minimum heat pump coverage (`wave1MinCoverage`) | 0.85 | 0 … 1 | ratio | Build brief 7.6 |
| Welle 1: minimum JAZ (`wave1MinJaz`) | 2.8 | 1 … 7 | factor | Build brief 7.6 |
| Welle 1: minimum CO₂ reduction (`wave1MinCo2Reduction`) | 0.5 | 0 … 1 | ratio | Build brief 7.6 |
| Welle 2: minimum JAZ (`wave2MinJaz`) | 2.5 | 1 … 7 | factor | Build brief 7.6 |


### Notes on the model

- **Design heat load** uses the city's Norm-Außentemperatur from DIN EN 12831 Beiblatt 1. Hourly demand uses the 2019 weather and a heating limit (Heizgrenze) that stands in for internal and solar gains.
- **Heat pump.** The heat pump is sized so that its capacity equals the space-heat demand at the bivalence point. Each hour it serves space heat first, at the heating-curve temperature, then hot water at 55 °C. It stops for any service above its maximum supply temperature, and the gas boiler covers the rest.
- **JAZ** is compressor-only (no pumps or controls). The datasheet COPs (EN 14511) include the outdoor fan.
- **η_C = 0.43** is calibrated once on 20 EN 14511 points of an R290 datasheet, the Viessmann Vitocal 250-A (mean 0.4296). It is never fitted to a measured JAZ.
- **PV** uses the same published physics as PVGIS:
  - Martin–Ruiz reflection losses on beam, diffuse and ground-reflected light, with the sun position from Spencer (1971);
  - Faiman module temperature with wind;
  - the Huld (2011) c-Si efficiency model;
  - 14 % system losses.

  On PVGIS's own 2020 Frankfurt irradiance it gives 1,115 kWh/kWp. PVGIS gives 1,110 for the same system.
- **Battery** dispatch is greedy: C-rate 0.5, √η_rt applied in each direction, SOC kept between 10 % and 100 %. Results are reported with and without the battery.
- **Cross-check against BDEW GKO.** For every building, the daily-sum correlation of the engine's heat with the GKO heat profile is above 0.8 (`src/domain/portfolio.test.ts`). The hourly correlation is reported but has no threshold.

## Data sources and licences

| Data | Source | Licence |
|---|---|---|
| Hourly in-plane irradiance (beam, diffuse, reflected), air temperature, wind; 2019; 8 cities; east and west at 10° plus horizontal | PVGIS 5.3 `seriescalc`, PVGIS-SARAH3 radiation, ERA5 meteorology, EU JRC: https://re.jrc.ec.europa.eu/api/v5_3/ | © European Union, free reuse with attribution (JRC/PVGIS terms) |
| BDEW standard load profile G1 (electricity) and GKO heat profile | `oemof.demand` 0.2.3 (formerly demandlib): https://github.com/oemof/oemof-demand | MIT (package); BDEW profiles are public |
| Design outdoor temperatures (Norm-Außentemperatur) | DIN EN 12831 Bbl. 1 (2004/2008), as reproduced in Jagnow/Wolff 2020, *Heizlastberechnung*, Tafel 0-13: https://www.delta-q.de/wp-content/uploads/Heizlastberechnung_2019.pdf. Cross-checked with two more sources (`docs/research_notes.md`) | Values cited; the standard is not redistributed |
| U-values by construction period | *Bekanntmachung der Regeln zur Datenaufnahme und Datenverwendung im Nichtwohngebäudebestand* (BMWi/BMI, 8 Oct 2020, BAnz AT 04.12.2020 B2), Tab. 2 and 3: https://www.bundesanzeiger.de/pub/publication/dKSgHHFEsKCYusfZibw/content/dKSgHHFEsKCYusfZibw/BAnz%20AT%2004.12.2020%20B2.pdf. From 2016: reference building of EnEV 2014 Anlage 2 Tab. 1, identical in GEG 2020 Anlage 2. Rows chosen and alternatives: `docs/research_uvalues.md` | Official publications, cited values |
| Heat pump datasheet (calibration of η_C) | Viessmann Vitocal 250-A datasheet 6195458 DE, 7/2023, p. 6: https://www.loebbeshop.de/media/69018/file/static/pdf/viessmann/datenblatt-vitocal-250-a.pdf | Manufacturer document, cited |
| Emission factors | UBA; gas 0.201 t/MWh and grid 0.38 t/MWh, identical to Project 1 | Cited values |
| RB1 heat load example | Ingenieurbüro Rolf Krause, *Heizlast berechnen nach DIN EN 12831*: https://www.das-ingenieurbuero.com/rechner/heizlast/ | Cited |
| RB2 heat pump field test | Fraunhofer ISE, *WPsmart im Bestand*, final report 2020, ID 350: https://wp-monitoring.ise.fraunhofer.de/wpqs-im-bestand/download/Berichte/BMWi-03ET1272A-WPsmart_im_Bestand-Schlussbericht.pdf | Cited |
| RB3 measured PV yield | Umwelt-Campus Birkenfeld / TH Ulm, *Ertragsstudie 2020*, Tab. A.7: https://www.umwelt-campus.de/fileadmin/Umwelt-Campus/User/HteHeesen/research/pv/Ertragsstudie_2020.pdf | Cited |

The 40 buildings are synthetic, generated deterministically (seed 20261124). They contain no real addresses, companies or personal data.

## Reproducing the data

```bash
cd pipeline
uv sync                               # Python 3.12, requests, pandas, oemof.demand, pytest
uv run python fetch_pvgis.py          # 24 PVGIS calls (cached in data/raw/pvgis), weather_hourly.csv, cities.csv
uv run python build_profiles.py       # profiles.csv (G1, office DHW, GKO per city; UTC, each sums to 1)
uv run python generate_buildings.py   # buildings.csv (40 buildings, deterministic)
uv run python fetch_references.py     # reference weather for RB2 and RB3
uv run python digitise_rb2.py         # RB2 flow temperature from the report's Abbildung 36 (needs poppler's pdftoppm)
uv run pytest -q
cd .. && pnpm db:seed
```

Cached responses are reused, so re-running is offline and produces identical files. Requests are limited to 5 calls/s, with backoff on HTTP 429/529.

## Limitations

- **One weather year (2019), and a mild one.** The lowest 2-day mean is around −4 °C against DIN design temperatures of −10 to −16 °C. So with the default bivalence point of −5 °C the heat pump covers 98.7–100 % of the heat, above re-green's ~90 % target. The sizing trade-off chart shows the smaller unit that reaches 90 %.
- **U-values are typical values per construction period** for unretrofitted components (official Bekanntmachung 2020), with metal-framed double glazing assumed for windows. Real buildings differ. With 60–75 % heat recovery, buildings from 2002 on reach 17–50 W/m² and 19–66 kWh/m²a, partly below the brief's rough plausibility band (30–110 W/m², 50–200 kWh/m²a).
- **No dynamic thermal simulation.** Internal and solar gains are represented only by the heating limit.
- **BDEW profiles are shifted to UTC with CET (UTC+1).** Daylight saving time is ignored.
- **The CO₂ "before" includes tenant electricity** (brief formula). So CO₂ reductions are 11–35 %, no building reaches Welle 1's 50 %, and all 40 are Welle 2 with default thresholds. The thresholds are adjustable assumptions.
- **No auxiliary energy** (pumps, controls) is included in the JAZ.

## Out of scope

- Dynamic thermal simulation (thermal mass, solar gains per facade, zones)
- Cooling demand
- Real customer buildings or personal data in the repository (own buildings can be added at runtime, in the 8 cities with stored weather)
- Editing a building's facts after it was added (delete and add it again)
- Grid fees, tariffs and finance (Project 1)
- User accounts and multi-tenancy
- Hydraulics, pipe sizing and radiator-by-radiator analysis
- Deployment to production: prepared, not performed
