"""Generates the deterministic 40-building sample portfolio (8 cities × 5 buildings)
and writes data/processed/buildings.csv. Same seed → byte-identical output.

Every city gets one building per construction band, so each band appears 8 times.
Rules follow the build brief, section 6.3. U-values per band are cited official typical
values (see U_VALUES below).
"""

from __future__ import annotations

import json
import random
import sys
from dataclasses import asdict, dataclass

import pandas as pd

from common import CITIES, PROCESSED

SEED = 20261124

BANDS = ("before_1978", "1979_1994", "1995_2001", "2002_2015", "from_2016")

# Typical U-values [W/m²K] of unretrofitted components by construction period, from
# "Bekanntmachung der Regeln zur Datenaufnahme und Datenverwendung im Nichtwohngebäudebestand"
# (BMWi/BMI, 8 Oct 2020, BAnz AT 04.12.2020 B2), Tab. 2 (pp. 4–6) and Tab. 3 (p. 6):
#   wall   = "Außenwand massive Konstruktion, sonstige Wandaufbauten über 20 cm"
#   roof   = "Dach – massive Konstruktion" (the source has no separate flat-roof row)
#   window = "Aluminium- oder Stahlfenster, Isolierverglasung", U_W
#   floor  = "Boden gegen Erdreich, Stahlbeton massiv"
# Source classes used: "1969 bis 1978", "1984 bis 1994", "1995 bis 2001", "ab 2002".
# "from 2016" is the reference building of EnEV 2014 Anlage 2 Tab. 1 (rows 1.1, 1.4, 1.8, 1.3),
# identical in GEG 2020 Anlage 2. Details and alternatives: docs/research_uvalues.md.
U_VALUES: dict[str, dict[str, float]] = {
    "before_1978": {"wall": 1.0, "roof": 1.3, "window": 4.3, "floor": 1.2},
    "1979_1994": {"wall": 0.60, "roof": 0.40, "window": 3.2, "floor": 0.60},
    "1995_2001": {"wall": 0.50, "roof": 0.30, "window": 1.9, "floor": 0.60},
    "2002_2015": {"wall": 0.40, "roof": 0.20, "window": 1.5, "floor": 0.50},
    "from_2016": {"wall": 0.28, "roof": 0.20, "window": 1.3, "floor": 0.35},
}

# Radiator design supply temperature: older buildings run hotter (brief: 55–70 °C).
BASE_SUPPLY_TEMP_C = {"before_1978": 70.0, "1979_1994": 66.0, "1995_2001": 62.0, "2002_2015": 58.0, "from_2016": 55.0}


@dataclass(frozen=True)
class Building:
    id: int
    name: str
    city_id: int
    construction_band: str
    bgf_m2: float
    floors: int
    aspect_ratio: float
    roof_area_m2: float
    window_ratio: float
    u_values: str
    air_change: float
    heat_recovery: float
    boiler_efficiency: float
    design_supply_temp_c: float
    electricity_kwh_a: float
    dhw_kwh_a: float


def round_to(value: float, step: float) -> float:
    return round(round(value / step) * step, 6)


def make_building(rng: random.Random, building_id: int, city_id: int, city_name: str, number: int, band: str) -> Building:
    bgf = round_to(rng.uniform(2_000, 20_000), 50)
    floors = rng.randint(3, 10)
    band_index = BANDS.index(band)

    if band == "from_2016":
        heat_recovery = round_to(rng.uniform(0.6, 0.75), 0.01)
    elif band == "2002_2015" and rng.random() < 0.5:
        heat_recovery = round_to(rng.uniform(0.6, 0.75), 0.01)
    else:
        heat_recovery = 0.0

    supply = BASE_SUPPLY_TEMP_C[band] + rng.uniform(-2.5, 2.5)
    return Building(
        id=building_id,
        name=f"Office {city_name} {number}",
        city_id=city_id,
        construction_band=band,
        bgf_m2=bgf,
        floors=floors,
        aspect_ratio=round_to(rng.uniform(1.5, 2.5), 0.05),
        roof_area_m2=round(bgf / floors, 1),
        window_ratio=round_to(rng.uniform(0.3, 0.5), 0.01),
        u_values=json.dumps(U_VALUES[band], sort_keys=True),
        # Older buildings leak more: the band shifts the 0.5–1.0 h⁻¹ range downwards for newer ones.
        air_change=round_to(min(1.0, max(0.5, 1.0 - 0.1 * band_index + rng.uniform(-0.1, 0.1))), 0.05),
        heat_recovery=heat_recovery,
        boiler_efficiency=round_to(rng.uniform(0.88, 0.95), 0.01),
        design_supply_temp_c=round_to(min(70.0, max(55.0, supply)), 0.5),
        electricity_kwh_a=round(bgf * round_to(rng.uniform(60, 120), 1)),
        dhw_kwh_a=round(bgf * round_to(rng.uniform(2, 5), 0.1)),
    )


def generate(seed: int = SEED) -> list[Building]:
    rng = random.Random(seed)
    buildings: list[Building] = []
    for city in CITIES:
        bands = list(BANDS)
        rng.shuffle(bands)
        for number, band in enumerate(bands, start=1):
            buildings.append(make_building(rng, len(buildings) + 1, city.id, city.name, number, band))
    return buildings


def main() -> int:
    frame = pd.DataFrame([asdict(b) for b in generate()])
    PROCESSED.mkdir(parents=True, exist_ok=True)
    frame.to_csv(PROCESSED / "buildings.csv", index=False)
    print(f"wrote {len(frame)} buildings")
    return 0


if __name__ == "__main__":
    sys.exit(main())
