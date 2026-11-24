# Research notes: reference data for the heat-load / heat-pump / PV engine

Compiled 2026-11-24. Every number below was read from the cited source (PDFs downloaded and text-extracted with `pdftotext -layout`, web pages read with a fetch tool). Values I **derived** myself are marked *derived*. Gaps are stated plainly.

---

## A) Norm-Außentemperatur θe

### A.1 Old national annex (DIN EN 12831 Beiblatt 1, table "Norm-Außentemperaturen für deutsche Städte > 20.000 Einwohner")

| City | θe [°C] | Source 1: Jagnow/Wolff, Tafel 0-13 | Source 2: FH Oldenburg lecture, Tab. 1a | Source 3: waermefinder.com |
|---|---|---|---|---|
| Frankfurt am Main | **−12** | −12 ("Frankfurt/Main") | not in excerpt | −12 (PLZ 60311) |
| Hamburg | **−12** | −12 | −12 (PLZ 20144*, zone 3, θm,e 8,5) | −12 (PLZ 20144) |
| München | **−16** | −16 | not in excerpt | −16 (PLZ 80331) |
| Berlin | **−14** | −14 | −14 (PLZ 10117*, zone 4, θm,e 9,5) | −14 (PLZ 10117) |
| Köln | **−10** | −10 | not in excerpt | −10 (PLZ 50667) |
| Stuttgart | **−12** | −12 | not in excerpt | −12 (PLZ 70173) |
| Leipzig | **−14** | −14 | −14 (PLZ 04103*, zone 4, θm,e 8,7) | not listed |
| Hannover | **−14** | −14 | −14 (PLZ 30159*, zone 3, θm,e 8,5) | not listed |

Sources and edition:
1. Jagnow, K.; Wolff, D.: *Berechnung der Heizlast*, manuscript for Recknagel/Sprenger "Taschenbuch", 2020. https://www.delta-q.de/wp-content/uploads/Heizlastberechnung_2019.pdf, **PDF p. 22, Tafel 0-13** "Korrekturfaktor für die Heizlast" (lists cities per θa,min class −18/−16/−14/−12/−10 °C). The text says these are "ältere Werte für die minimale Normaußentemperatur nach der Heizlastnorm von 2004". All 8 cities are in it.
2. Mayer, U.: *Kapitel IIa: Anlagen zur Heizlastberechnung*, FH Oldenburg/Ostfriesland/Wilhelmshaven, WS 07/08. http://www.bosy-online.de/Klimazonen/02b_anlagen_heizlast.pdf, **Kapitel IIa pp. 2–5, Tabelle 1a**, labelled "aus DIN EN 12831 Bbl. 1 – Nationaler Anhang (April 2004) + Änderung A1 (März 2005)". This is only an excerpt for climate zones 1–4, so Frankfurt, München, Köln and Stuttgart are not in it.
3. https://waermefinder.com/norm-aussentemperatur-plz. The page says its values are "DIN EN 12831 Beiblatt 1:2008-07, Nationaler Anhang NA, Tabelle 1 (Fassung 2008)". It is a commercial tool page, so treat it as a secondary source.

**Edition caveat:** Sources 1 and 2 cite the 2004 national annex, and source 3 says it uses the 2008-07 Beiblatt. All three agree for every city they cover. I could not read the original 2008 Beiblatt (it is paywalled and withdrawn).

### A.2 Current DIN/TS 12831-1:2020-04 (θe,Ref per PLZ)
Only ranges for some cities could be verified, from Jagnow/Wolff 2020, **PDF p. 6, Tafel 0-2**:
- Hamburg −10,5 … −8,2 °C
- Frankfurt/Main −10,1 … −8,2 °C
- München −13,9 … −11,1 °C

I could not verify single PLZ values for these, or any 2020 values for Berlin, Köln, Stuttgart, Leipzig or Hannover. The BWP climate map and haustechnikdialog pages are behind Cloudflare or a JS front end. The REHAU ITG manuscript was blocked (HTTP 403).

**Recommendation:** use the Beiblatt-1 (2004/2008) column for the engine's default city list. It is fully verified, one integer per city, and matches the simplified method.

Thermal-bridge allowance from the same Beiblatt (source 2, Kapitel IIa p. 7, Tabelle 3): ΔU_WB = 0,10 W/(m²K) with no thermal-bridge treatment, 0,05 W/(m²K) with junctions per DIN 4108 Beiblatt 2, otherwise a detailed ΣΨ·l/A per EN ISO 10211.

---

## B) Reference buildings

### RB1: Design heat load, simplified DIN EN 12831 whole-building example

**Chosen source:** Ingenieurbüro Rolf Krause, "Heizlast berechnen nach DIN EN 12831: Rechner mit Beispiel", https://www.das-ingenieurbuero.com/rechner/heizlast/ (author Dipl.-Ing. Rolf Krause; page date 19.11.2026; cites DIN EN 12831-1 with Beiblatt 1, DIN EN ISO 13370 and DIN 4108 Bbl. 2).

**Why it fits:** it is a whole-building, single-zone calculation with the same structure as the engine: Σ U·A for each element, a ground-slab factor of 0.5, a flat ΔU_WB over the whole envelope area, H_V = 0.34·n·V, and multiplication by (θint − θe). No room-by-room steps, no reheat, no HR. So every engine term maps one-to-one. **Limitation:** it is an illustrative building (a partly renovated two-storey single-family house, Lower Rhine), not a measured real building, and it comes from a commercial engineering-firm website rather than a standard or textbook.

Inputs (as published):
- Outer dimensions 10 m × 8 m, 2 heated storeys, storey height 2.5 m, window share 25 %
- θe = −10 °C, θint = 20 °C, ΔT = 30 K, no night setback
- Floor area per storey 80 m², perimeter 36 m, gross wall 180 m², usable area 160 m², heated volume V = 400 m³, envelope A = 340 m²

| Element | A [m²] | U [W/(m²K)] | Factor | Φ [W] |
|---|---|---|---|---|
| External wall (net) | 135 | 0.30 | 1 | 1,215 |
| Windows | 45 | 1.30 | 1 | 1,755 |
| Roof | 80 | 0.20 | 1 | 480 |
| Ground slab | 80 | 0.40 | 0.5 | 480 |
| Thermal bridges | 340 | ΔU_WB 0.05 | 1 | 510 |
| **Φ_T** | | | | **4,440** |

- Ventilation: n = 0.5 h⁻¹, Φ_V = 400 × 0.5 × 0.34 × 30 = **2,040 W** (no heat recovery)
- **Result: Φ_HL = 6,480 W ≈ 6.5 kW, 40.5 W/m²**
- *Derived:* H_T = 148 W/K, H_V = 68 W/K.
- The page also gives generator sizing (+10 % for supply blocking ≈ 7.1 kW, +0.8 kW DHW ≈ 7.9 kW). These are not part of Φ_HL.

**Alternatives checked (not chosen):**
- Jagnow/Wolff, delta-q "Beispiel 1" (2009, https://www.delta-q.de/wp-content/uploads/heizlast_beispiel_1_2009.pdf). Detailed room-by-room DIN EN 12831 for an EFH at Wolfenbüttel: θe −14 °C, ΔU_WB 0,05, n50 3,0, H_T,e 220,1 W/K, V_N 531,4 m³. The forms holding the results are images, not text, and the file is marked "Weitergabe nur nach Absprache".
- wbs "EFH Musterbeispiel", Würzburg, DIN/TS 12831-1:2020-04 (https://www.heizlast.de/images/stories/heizlastberechnung/wbs_HEIZLAST_MUSTERBEISPIEL.pdf, p. 1 and G1). Φ_HL,Geb = 5,7 kW, θe = −11,0 °C, ΔU_TB 0,05, V_e 479 m³, A_env 479 m², KWL with 90 % HR. It is room-by-room with mechanical ventilation, so the simplified engine cannot reproduce it one-to-one.
- ibo-plan example (https://www.ibo-plan.de/tga/heizung/heizlastberechnung/Heizlastberechnung-Beispiel.pdf): detailed method, Φ_N,Geb = 6344 W, θe −12 °C. Same limitation.

### RB2: Heat pump JAZ from field monitoring

**Source:** Günther, D.; Wapler, J.; Langner, R.; Helmling, S.; Miara, M. et al.: *Wärmepumpen in Bestandsgebäuden – Ergebnisse aus dem Forschungsprojekt „WPsmart im Bestand“*, Abschlussbericht, Fraunhofer ISE, 2020. https://wp-monitoring.ise.fraunhofer.de/wpqs-im-bestand/download/Berichte/BMWi-03ET1272A-WPsmart_im_Bestand-Schlussbericht.pdf (258 PDF pages; appendix "Steckbriefe").

**Important limitation:** the report deliberately anonymises the systems. It says (main text, chapter 3) that "durch das bewusste Auslassen von Informationen oder der Rundung von Norm-Leistungszahlen" the specific heat-pump makes are kept anonymous. So **the location (town), heat-pump model and per-unit rated COP are not published.** Only the fleet range is given: the A2/W35 Norm-Leistungszahlen of the air-source units were 3,2–4,2 (Abbildung 21). Outdoor temperatures came from on-site sensors or the nearest DWD station. I found no per-building field study with model, location and JAZ that is both modern and openly published.

**System boundary JAZ 3 (WP & HS)** (PDF p. 145, Steckbrief explanation): heat supplied by the heat pump plus heating rod, before any storage, divided by the electricity of compressor, controls, source fan/pump and heating rod. For air-source units the defrost heat is subtracted. Evaluation period July 2018 – June 2019.

**Candidate 1: ID 350** (PDF p. 217). Chosen because it is air-water, has 0 % heating-rod use, no boiler, stove or solar, and radiators only.
- Building: detached multi-family house with 3 flats (1997), all heated by the HP; heated area **197 m²**; roof retrofitted 2015 (180 mm), some windows replaced 2015
- HP: Außenluft, inverter-controlled (Abb. 36 caption), installed 2016; heating rod in the supply line for space heating and DHW
- Emitters: Plattenheizkörper only
- Specific heat consumption **91 kWh/(m²a)**, which includes all generators. *Derived:* 91 × 197 ≈ **17,927 kWh/a** total heat
- DHW share of the HP system's heat **12 %**. *Derived:* ≈ 2,151 kWh DHW and ≈ 15,776 kWh space heating
- Mean HP space-heating circuit temperature (energy-weighted mean of supply and return) **35,8 °C**; mean DHW charging temperature **48,5 °C**
- Heating rod / compressor electricity, SH/DHW: **0 % / 0 %**
- **JAZ 3 = 3,8**
- Main text (ch. 5.2.1) attributes the high JAZ to the low DHW share and a "vergleichsweise hohe Norm-Leistungszahl". The value itself is not published.
- Outdoor temperature taken from the nearest DWD station (ch. 3.4.4)

**Candidate 2: ID 349** (PDF p. 215)
- Detached single-family house (1962), 2 storeys, heated area **160 m²**; 2010 retrofit with 140 mm ETICS and triple glazing
- Außenluft, inverter-controlled, installed 2014; heating rod in the supply line; radiators only
- Specific heat consumption **75 kWh/(m²a)**. *Derived:* ≈ 12,000 kWh/a
- DHW share **15 %**; mean HP circuit temperature **31,5 °C**; DHW charging **49,2 °C**; heating rod **0 %/0 %**
- **JAZ 3 = 3,3**. The main text gives the maximum supply temperature of this radiator system as 37,9 °C.

**Why it fits:** the engine computes a seasonal JAZ from a heat demand split (SH/DHW), supply temperatures and a COP model with η_C. These Steckbriefe provide exactly the measured outputs: heat delivered, DHW share, energy-weighted circuit temperatures, backup-heater share = 0, and JAZ at a defined boundary. The missing rated COP has to come from a generic datasheet (item C). So this is a plausibility check of the full chain, not a model-specific calibration.

### RB3: PV annual yield

I could not find a single real German rooftop system whose operator publishes kWp, tilt, azimuth **and** measured annual yield. Systems checked:
- Rotes Rathaus Berlin: 38,4 kWp, "Ausrichtung: Süden", 36 MWh/a not stated as measured, no tilt. https://www.berlin.de/solarcity/solarzentrum/information/leuchtturmprojekte/denkmalgeschuetztes-rotes-rathaus-erzeugt-solarstrom/
- ESMT Berlin: 366 kWp, east-west, no tilt, no yield.
- Ratingen, Karl-Mücher-Weg 15: 13,06 kWp, measured yields 2014–2022 (e.g. 2022: 9.345 kWh; 2020: 10.583 kWh). Modules are integrated in the roof membrane, and no tilt or azimuth is given, so it is not usable. https://www.stadt-ratingen.de/fileadmin/user_upload/Bilder/25/25.3/25.3_Energie/PV_Ertragsuebersicht_fuer_Homepage_2023a.pdf
- Köln Energiebericht 2023 Anhang 3: yields are kWp × 900, so they are estimates, not measurements.
- Wiener Rathaus: 234,5 kWp, expected yield only, no geometry, not in Germany.

**Chosen reference: measured regional yield for a defined geometry, plus PVGIS for the same geometry.**

(a) Measured: te Heesen, H.; Herbort, V.; Rumpler, M.: *Studie zum Ertrag von Photovoltaikdachanlagen 2020 in Deutschland*, Umwelt-Campus Birkenfeld / TH Ulm (Feb. 2020, updated Apr. 2022). https://www.umwelt-campus.de/fileadmin/Umwelt-Campus/User/HteHeesen/research/pv/Ertragsstudie_2020.pdf
- Basis: measured daily yields from monitored rooftop systems with known PLZ, orientation and tilt. All values refer to systems **≤ 30 kWp, south (~180°), ~30° tilt**. No correction is needed for azimuth 150–210° and tilt 15–40° (ch. 5, p. 14).
- **Table A.7, PLZ region 60 (Frankfurt am Main), calendar year 2020** (printed p. 66): "ausreichend" 911,6 / "gut" **1000,0** / "sehr gut" **1082,1** / "Obergrenze" 1164,2 kWh/kWp.
- How to read the columns: per section A.1 (p. 26/27), "gut" means above the regional median and "sehr gut" means above the 3rd quartile. So I read 1000,0 as the median and 1082,1 as the Q3 threshold. That reading is mine, not a quoted definition. The study uses Q3 as its reference value for a well-built system (ch. 5).
- Germany-wide 2020 average: 1 096 kWh/kWp (ch. 5.1).

(b) PVGIS for the same geometry, Frankfurt city centre (lat 50.1109, lon 8.6821; coordinates chosen by me, not a documented system), 10 kWp, 30°, south, 14 % loss:
- PVcalc (long-term 2005–2023, PVGIS-SARAH3, ERA5): **E_y = 10,737.77 kWh/a** (≈ 1,073.8 kWh/kWp); H(i)_y = 1,353.85 kWh/m²; l_total −20.69 %.
  URL: https://re.jrc.ec.europa.eu/api/v5_3/PVcalc?lat=50.1109&lon=8.6821&peakpower=10&loss=14&angle=30&aspect=0&raddatabase=PVGIS-SARAH3&outputformat=json
- seriescalc for 2020 only (sum of hourly P): **11,098.06 kWh** (≈ 1,109.8 kWh/kWp, *derived* from the hourly series).
  URL: https://re.jrc.ec.europa.eu/api/v5_3/seriescalc?lat=50.1109&lon=8.6821&peakpower=10&loss=14&angle=30&aspect=0&raddatabase=PVGIS-SARAH3&pvcalculation=1&startyear=2020&endyear=2020&outputformat=json

**Why it fits:** the engine takes site, kWp, tilt and azimuth and returns an annual yield. The Umwelt-Campus table is a *measured* yield for exactly one geometry (S/30°) and one region and year (PLZ 60, 2020). PVGIS gives the model value for the same inputs and year. It is not a single named building; no such building with complete published data was found.

---

## C) Air-water heat pump datasheet (EN 14511 COP points, R290)

The RB2 buildings' models are anonymised, so a generic current R290 unit is used.

**Source:** Viessmann, *Datenblatt VITOCAL 250-A*, Luft/Wasser-Wärmepumpe Monoblock, 2,1 bis 13,4 kW, Best.-Nr. 6195458 DE, edition 7/2023. Copy hosted by a retailer: https://www.loebbeshop.de/media/69018/file/static/pdf/viessmann/datenblatt-vitocal-250-a.pdf. Refrigerant ("Arbeitsmittel") **R290**; max. supply temperature 70 °C.

**PDF p. 6, "Technische Daten – Wärmepumpen mit Außeneinheit 230 V~", Typ AWO-M-E-AC/AWO-M-E-AC-AF 251.A**

| Point (EN 14511) | | 04 | 06 | 08 | 10 | 13 |
|---|---|---|---|---|---|---|
| A2/W35 | Q [kW] | 2,5 | 3,1 | 4,0 | 5,8 | 6,7 |
| | P_el [kW] | 0,63 | 0,78 | 1,08 | 1,31 | 1,68 |
| | COP | 4,00 | 4,00 | 3,70 | 4,46 | 3,98 |
| A7/W35 (ΔT 5 K) | Q [kW] | 4,0 | 4,8 | 5,6 | 7,3 | 8,1 |
| | P_el [kW] | 0,78 | 0,94 | 1,14 | 1,38 | 1,56 |
| | COP | 5,1 | 5,1 | 4,9 | 5,31 | 5,21 |
| A−7/W35 | Q [kW] | 3,8 | 5,6 | 6,5 | 9,7 | 11,1 |
| | P_el [kW] | 1,19 | 1,87 | 2,41 | 3,07 | 3,75 |
| | COP | 3,2 | 3,0 | 2,7 | 3,16 | 2,97 |
| A−7/W55 | Q [kW] | 3,5 | 5,2 | 6,2 | 9,2 | 10,6 |
| | P_el [kW] | 1,58 | 2,39 | 2,97 | 4,31 | 4,60 |
| | COP | 2,2 | 2,2 | 2,1 | 2,1 | 2,3 |
| SCOP W35 / W55 (EU 813/2013, average climate) | | 4,8 / 3,7 | 4,7 / 3,6 | 4,5 / 3,6 | 5,01 / 3,87 | 4,96 / 3,93 |

The 400 V variants (AWO-E-AC 251.A10/A13, PDF pp. 8–9) have the same A2/W35, A7/W35 and A−7/W35 values but different A−7/W55 values: 10: 6,75 kW / 2,27 kW / COP 2,97; 13: 7,56 kW / 2,33 kW / COP 3,4.

**Calibration caveat:** for this inverter unit the EN 14511 points are taken at different compressor speeds. For example, size 10 gives 5,8 kW at A2 but 9,7 kW at A−7. So the COP values combine part-load and full-load conditions. No A2/W55 or A7/W55 COP is given.

Not used: Vaillant aroTHERM plus 8.1 product flyer (https://www.vaillant.de/api/download/document/de/flyer_produktinfo-arotherm-plus8.1_1429692.pdf, "Stand 07/26"). It has A−7/W35, A2/W35 and A7/W35 points, but the extracted table has merged columns that cannot be assigned to sizes reliably, and it does not name the test standard.


## Addendum (24 Nov 2026): definition of "T_WP_Heizkreis (mittel)"

From the WPsmart final report, appendix "A: Erläuterung zu den Steckbriefen" (PDF p. 144): "T_WP_Heizkreis (mittel) und T_WP_TWS-Beladung (mittel): Energetisch gewichteter Mittelwert der Vorlauf- und Rücklauftemperatur der Wärmepumpe im Betriebsmodus Raumheizung bzw. Trinkwassererwärmung."

So the 35.8 °C for ID 350 is a flow/return mean. The flow and return temperatures over outdoor temperature for ID 350 appear only as a scatter plot (Abbildung 36, PDF p. 218), with no numeric values. Section 4.9.2 (pp. 59–61) gives energy-weighted flow/return pairs only for the extremes of each emitter group (radiators: 35/28 °C to 58/49 °C), without naming the IDs.

**Follow-up (approved digitisation).** `pipeline/digitise_rb2.py` digitises Abbildung 36. The weighted flow−return spread is 5.80 K, giving a flow temperature of 38.7 °C. Check: the digitised weighted circuit mean is 35.45 °C, against the documented 35.8 °C.
