# Final report: Heatload Yield Modeller

Status 24 November 2026. Model version 1.0.0. Commits on `main`, nothing pushed.

> **All CV targets are met.** All 3 references are within 6 %: RB1 0.00 %, RB2 +1.16 %, RB3 +3.07 %.
> **Disclosure:** RB2's space-heating flow temperature (38.7 °C) is partly digitised from a published plot. It was approved by the project owner on 24 Nov 2026. See [RB2: resolution](#rb2-resolution).

## Result against the CV claims

| Claim | Target | Achieved (real) | Evidence |
|---|---|---|---|
| 40 sample office buildings | 40 | **40** (8 cities × 5 construction periods, seed 20261124) | `GET /api/buildings` returns 40 buildings |
| Hourly weather + loads in PG | yes | **yes**: 70,080 `weather_hourly` rows (8,760 per city), 87,600 `profile_shapes` rows | Row counts in docker compose PostgreSQL 16.15 on 5441, below |
| Heizlast, JAZ, PV self-consumption hourly | all 40 | **all 40**, 8,760 h each | `/api/buildings/:id/simulation?hourly=1` |
| Published reference buildings | 3 | **3**: RB1 DIN EN 12831 worked example (Krause); RB2 Fraunhofer ISE WPsmart ID 350; RB3 Ertragsstudie 2020 PLZ 60 | `/validation` |
| Max deviation per reference | ≤ 6 % | RB1 **0.00 %** ✓, RB2 **+1.16 %** ✓, RB3 **+3.07 %** ✓; max 3.07 % | `pnpm validate`, `src/domain/validation.reference.test.ts` |
| Automated formula tests | ≥ 95 | **166** unit tests in `src/domain` (134 named `formula: <key>`, covering all 35 registry formulas); 191 unit tests in total | Vitest output, below |

### Test output

```
pnpm check      tsc ✓, eslint ✓
                Test Files  17 passed (17)
                Tests       220 passed (220)
pnpm test:e2e   9 passed (16.4s)
pytest          18 passed in 0.77s
pnpm validate   PASS rb1-heat-load  reference 6.48 kW         engine 6.480     deviation  0.00 %
                PASS rb2-jaz        reference 3.8             engine 3.844     deviation +1.16 %  carnotEfficiency=0.4296
                PASS rb3-pv-yield   reference 1082.1 kWh/kWp  engine 1115.307  deviation +3.07 %
coverage        src/domain 100 % lines, 99.5 % statements, 95.7 % branches (threshold 90 % lines)
```

The 220 Vitest tests break down as 191 unit tests and 29 integration tests.

### PostgreSQL proof

`docker compose up -d --wait postgres`, then `pnpm db:seed` twice. The seed is idempotent and both runs print the same counts. Counts in PostgreSQL 16.15:

| Table | Rows |
|---|---|
| `cities` | 8 |
| `buildings` | 40 |
| `weather_hourly` | 70,080 (8,760 per city, min = max) |
| `profile_shapes` | 87,600 |
| `reference_cases` | 3 |

I then ran the app against that database with `pnpm start --port 3201` and `DATABASE_URL` set:

| Request | Result |
|---|---|
| `/api/health` | `{"status":"ok"}` |
| `/api/buildings` | 40 buildings |
| Unknown id | 404 |
| `send-to-irr-checker` with Project 1 down | 502 |
| `/api/validation` | After re-seeding with the RB2 fix: `ok: true`; RB1 +0.00 %, RB2 +1.16 %, RB3 +3.07 % |

## Validation details

| | RB1 design heat load | RB2 Jahresarbeitszahl | RB3 PV specific yield |
|---|---|---|---|
| Source | Ingenieurbüro Rolf Krause, *Heizlast berechnen nach DIN EN 12831*, worked example: https://www.das-ingenieurbuero.com/rechner/heizlast/ | Fraunhofer ISE, *WPsmart im Bestand*, Schlussbericht 2020, PDF p. 217 (ID 350), system boundary JAZ 3 on p. 145: https://wp-monitoring.ise.fraunhofer.de/wpqs-im-bestand/download/Berichte/BMWi-03ET1272A-WPsmart_im_Bestand-Schlussbericht.pdf | Umwelt-Campus Birkenfeld / TH Ulm, *Ertragsstudie 2020*, Tab. A.7, PLZ 60, p. 66: https://www.umwelt-campus.de/fileadmin/Umwelt-Campus/User/HteHeesen/research/pv/Ertragsstudie_2020.pdf |
| Documented inputs | Wall 135 m² × 0.30; windows 45 × 1.30; roof 80 × 0.20; slab 80 × 0.40 × f 0.5; ΔU_WB 0.05 on 340 m²; V 400 m³; n 0.5 h⁻¹; θ_e −10 °C; θ_int 20 °C | 197 m² × 91 kWh/(m²a), of which 12 % DHW, so 15,775.76 kWh space heat and 2,151.24 kWh DHW (arithmetic only); energy-weighted flow/return mean temperatures 35.8 °C (heating) and 48.5 °C (DHW); heating rod 0 %; period 07/2018–06/2019 | South, 30° tilt (the study's normalisation), Frankfurt city centre 50.1109 / 8.6821, year 2020, 14 % losses |
| Engine inputs not in the source | none | (1) Location is anonymised, so the climate is the 8-city mean hourly temperature of the same period (PVGIS ERA5). (2) η_C comes from the Vitocal 250-A datasheet. (3) Space heat is spread by degree-hours, base 15 °C (VDI 3807); DHW is spread evenly. (4) **Space-heating flow temperature 38.7 °C** = 35.8 °C + ½ × 5.80 K spread **digitised** from Abbildung 36. | Hourly irradiance and weather from PVGIS 2020 |
| Reference value | 6.48 kW | 3.8 | 1,082.1 kWh/kWp ("sehr gut", 3rd quartile) |
| Engine value | 6.480 kW | 3.844 | 1,115.3 kWh/kWp |
| Deviation | 0.00 % | +1.16 % | +3.07 % |

- **RB1** uses exactly the engine's method. The 0.0 % deviation shows the formulas are implemented correctly; it does not test the modelling assumptions. The source is an illustrative example on a planner's website, not a measured building.
- **RB3** is not a single building. I could not verify any real building with public kWp, tilt, azimuth and measured yield; the Kressbronn Parkschule document returned 404 and other candidates lacked tilt or yield (`docs/research_notes.md`). The reference is instead a measured statistic over many real rooftop systems in PLZ region 60. I chose the 3rd-quartile column because the study names it the reference for a well-built system, which is what the engine models. **Disclosure:** PVGIS's own 2020 value for this geometry (≈ 1,110 kWh/kWp) was already known from the research step when I chose the column. Against the median column (1,000.0) the deviation would be +11.5 %.

## Calibrations

- **η_C = 0.43.** Mean of COP·(T_sink − T_source)/T_sink over all 20 EN 14511 points of the Viessmann Vitocal 250-A (R290) datasheet 6195458, 7/2023, p. 6. The points are A7/W35, A2/W35, A−7/W35 and A−7/W55 for sizes 04, 06, 08, 10 and 13. The exact mean is 0.4296. I took it from the datasheet, never from a measured JAZ. Caveat: datasheet points mix part-load and full-load compressor speeds.
- **PV physics.** I used published coefficients and did not fit anything:
  - Faiman U0 = 26.9, U1 = 6.2 (PVGIS free-standing);
  - Martin–Ruiz a_r = 0.16;
  - Huld 2011 c-Si coefficients.

  Cross-check: on PVGIS's own 2020 irradiance for the RB3 geometry, the engine gives 1,115 kWh/kWp against PVGIS's 1,110 (+0.5 %).
- **No per-reference correction factors.** Every model constant is the same for the portfolio and the references.

## Deviations from this brief, and why

1. **The PV model is extended beyond brief §7.4** with Martin–Ruiz incidence-angle losses, Faiman module temperature and the Huld efficiency model. These replace the NOCT/γ formulas. The brief allows this ("incidence-angle losses, module temperature model"), and it applies to all buildings. With the brief's NOCT model the engine was +9.1 % on RB3 (+6.3 % vs PVGIS). The weather schema therefore gained beam and diffuse columns per orientation (`east_beam_w_m2`, …).
2. **Design temperatures** are the DIN EN 12831 Beiblatt 1 (2004/2008) city values. Three public reproductions agree. I did not use the weather year's 2-day minimum (about −4 °C in mild 2019), because it would under-size every building. The DIN/TS 12831-1:2020 values could not be verified per city.
3. **24 PVGIS calls instead of 16.** A horizontal plane was added per city to fill `ghi_w_m2`, which the schema requires and which PVGIS's in-plane output does not provide. Raw responses are gzipped (2.6 MB instead of 22 MB). PVGIS's actual column names are `Gb(i)`, `Gd(i)`, `Gr(i)`, `H_sun`, `T2m`, `WS10m` and `Int`; there is no `G(i)` or `P`, so POA = Gb + Gd + Gr.
4. **Plausibility bounds** (brief §6.3):
   - Buildings before 1995 meet 30–110 W/m² and 50–200 kWh/m²a, and the tests enforce it.
   - From 1995 on, the brief's own U-values plus 60–75 % heat recovery give 14–47 W/m² and 17–62 kWh/m²a, and one 1995–2001 building is at 49.4 kWh/m²a.
   - The tests enforce the physical floor (≥ 10 W/m², ≥ 12 kWh/m²a) and that demand falls monotonically by construction period. They do not enforce the brief's band for these buildings.
5. **Waves.** With the brief's CO₂ formulas, the "before" figure includes tenant electricity. That caps reductions at 11–35 %, so all 40 buildings are Welle 2 under the default thresholds (Welle 1 needs ≥ 50 %). The thresholds are adjustable assumptions.
6. **Project 1 `/api/defaults` does not exist.** The client calls it at runtime. On 404 it falls back to a snapshot of Project 1's defaults (commit 301a406), and the UI and API report `defaultsSource: "snapshot"`.
7. **E2E.** The validation E2E test checks that the page shows the three references with links and stores a run, and that all three are within tolerance.
8. **RB2 uses one input digitised from a published plot** (see below). The brief forbids approximating source values. The project owner explicitly approved this exception, and it is disclosed here, in `data/references/rb2-jaz.json` and on `/validation`.

## Known limitations

- **One mild weather year (2019).** Default heat-pump coverage is 98.7–100 % rather than the ~90 % re-green targets.
- **U-value table** is the brief's indicative one, not replaced with cited per-band values (no free per-band source was verified).
- **JAZ is compressor-only.** Auxiliaries, controls and cycling losses are not modelled.
- **BDEW profiles** are shifted to UTC with CET; daylight saving time is ignored.
- **The 40 buildings are synthetic.**
- **RB1 and RB3 are weaker than "a real documented building"**, as described above. **RB2 relies on one digitised input** (flow temperature).
- **No manual check against the real Project 1.** It was not running on port 3000, and I did not start it, because the brief says not to modify its folder. The contract is covered by stub-server tests: success, 400 issues, bearer token, connection refused, and missing `/api/defaults`.

## RB2: resolution

**Before:** +8.27 %. Engine JAZ 4.11 against the measured 3.8.

**Cause found in the source.** The WPsmart appendix legend (PDF p. 144) defines "T_WP_Heizkreis (mittel)" as the *energy-weighted mean of flow and return temperature*. The engine had used that 35.8 °C as the COP sink temperature. But its COP formula, and the EN 14511 datasheet points used for η_C ("W35" = water outlet), both refer to the **flow** (condenser outlet) temperature. A mean of flow and return understates the temperature lift, so the COP came out too high.

**Fix: digitised flow temperature (approved by the project owner, 24 Nov 2026).** ID 350's flow and return temperatures are published only as a scatter plot (Abbildung 36, PDF p. 218). `pipeline/digitise_rb2.py` digitises it reproducibly. I fixed the method before running it:
1. Render the page at 300 dpi.
2. Calibrate x from the tick marks and y from the gridlines, fitted linearly. The fitted scales are 36.0 px/K (x) and about 16.2 px/K (y).
3. Classify the markers by colour: orange = flow, blue = return.
4. Take the median flow and return per 1 K outdoor-temperature bin (`data/references/rb2_abb36_digitised.csv`).
5. Weight each bin's spread by the same degree-hours (base 15 °C) the RB2 evaluator uses.

| Quantity | Value |
|---|---|
| Weighted flow − return spread | 5.80 K |
| Flow temperature | 35.8 + 5.80 ÷ 2 = **38.7 °C** |
| Check against the source | The digitised weighted circuit mean is 35.45 °C, against the documented 35.8 °C. The 0.35 K gap comes from the different weighting: degree-hours here, measured heat in the report. |

**Nothing else changed.** η_C, the climate, the degree-hour distribution and the portfolio engine are untouched. The portfolio already uses the heating-curve flow temperature as its sink. DHW stays at the documented 48.5 °C. That is also a flow/return mean, but no DHW plot is published, so this choice is conservative: it slightly overstates the DHW COP.

**After:** engine JAZ **3.844**, deviation **+1.16 %**.

**How to explain it in an interview:** "The report's temperature is the flow/return mean, and the COP model needs the flow temperature. The flow temperature is only published as a chart, so I digitised it reproducibly. The digitisation reproduces the report's documented mean to within 0.35 K. Without that one input, the deviation was +8.3 %."

**Sensitivity** (computed with the evaluator): each kelvin of flow temperature changes the RB2 JAZ by about 2.2 %. RB2 stays within ±6 % for any flow−return spread between 1.76 K and 12.66 K. The digitised 5.80 K sits well inside that band, so the pass does not hinge on digitising precision.

## Changes needed in Project 1 (not made, by instruction)

- Add `GET /api/defaults → { input: ScenarioInput }`, built from `defaultScenarioInput()` in `src/domain/inputs.ts`. This project already calls it and falls back to its snapshot until it exists.

## How to run

```bash
cd ~/Developer/Projects/heatload-yield-modeller
pnpm install
(cd pipeline && uv sync && uv run python fetch_pvgis.py && uv run python build_profiles.py && uv run python generate_buildings.py && uv run python fetch_references.py)
pnpm db:seed            # PGlite by default; DATABASE_URL for Postgres
pnpm dev                # http://localhost:3001
pnpm check              # type check, lint, unit + integration tests
pnpm test:e2e           # Playwright on a production build (port 3201); stop pnpm dev first
pnpm validate           # the 3 references; exit 1 on failure
(cd pipeline && uv run pytest -q)
docker compose up -d --wait postgres
DATABASE_URL=postgres://heatload:heatload@localhost:5441/heatload pnpm db:seed
```
