"""Download (and cache) PVGIS 5.3 hourly irradiance and weather, then write
data/processed/weather_hourly.csv and data/processed/cities.csv.

PVGIS seriescalc with pvcalculation=0 and components=1 returns, per hour:
Gb(i), Gd(i), Gr(i) (beam, diffuse, reflected in-plane irradiance, W/m²),
H_sun (sun height, °), T2m (air temperature, °C), WS10m (wind, m/s), Int.
The in-plane total is Gb(i) + Gd(i) + Gr(i). Timestamps are UTC ("20190101:0010"
= hour 00:00–01:00 UTC, averaged).
"""

from __future__ import annotations

import gzip
import json
import sys
import time
from pathlib import Path

import pandas as pd
import requests

from common import CITIES, HOURS, ORIENTATIONS, PROCESSED, RAW_PVGIS, WEATHER_YEAR, City, Orientation, slug

BASE_URL = "https://re.jrc.ec.europa.eu/api/v5_3/seriescalc"
MIN_SECONDS_BETWEEN_CALLS = 0.2  # at most 5 calls/s, well under the 30 calls/s PVGIS limit

# Norm-Außentemperatur θ_e per DIN EN 12831 Beiblatt 1 (2004/2008 national annex), table of
# German towns > 20,000 inhabitants. The standard is not freely available; the values are
# taken from reproductions that agree with each other (see docs/research_notes.md):
# Jagnow/Wolff 2020, "Heizlastberechnung", Tafel 0-13 (PDF p. 22), delta-q.de; FH Oldenburg
# lecture notes (Tabelle 1a); waermefinder.com (Beiblatt 1:2008-07).
DIN_DESIGN_TEMP_C: dict[str, float] = {
    "Frankfurt": -12.0,
    "Hamburg": -12.0,
    "München": -16.0,
    "Berlin": -14.0,
    "Köln": -10.0,
    "Stuttgart": -12.0,
    "Leipzig": -14.0,
    "Hannover": -14.0,
}
DESIGN_TEMP_SOURCE = "DIN EN 12831 Bbl. 1 (2004/2008), via Jagnow/Wolff 2020 Tafel 0-13, https://www.delta-q.de/wp-content/uploads/Heizlastberechnung_2019.pdf"


def cache_path(city: City, orientation: Orientation) -> Path:
    return RAW_PVGIS / f"{slug(city.name)}_{orientation.key}_{WEATHER_YEAR}.json.gz"


def request_params(city: City, orientation: Orientation) -> dict[str, object]:
    return {
        "lat": city.lat,
        "lon": city.lon,
        "startyear": WEATHER_YEAR,
        "endyear": WEATHER_YEAR,
        "pvcalculation": 0,
        "angle": orientation.angle,
        "aspect": orientation.aspect,
        "raddatabase": "PVGIS-SARAH3",
        "components": 1,
        "outputformat": "json",
    }


def fetch(city: City, orientation: Orientation, session: requests.Session) -> dict:
    return fetch_cached(request_params(city, orientation), cache_path(city, orientation), session)


def fetch_cached(params: dict[str, object], path: Path, session: requests.Session) -> dict:
    """Returns the cached response, or downloads it with retry and backoff on 429/529."""
    if path.exists():
        return json.loads(gzip.decompress(path.read_bytes()))

    for attempt in range(6):
        time.sleep(MIN_SECONDS_BETWEEN_CALLS)
        response = session.get(BASE_URL, params=params, timeout=120)
        if response.status_code in (429, 529):
            time.sleep(2**attempt)
            continue
        response.raise_for_status()
        payload = response.json()
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(gzip.compress(json.dumps(payload, separators=(",", ":")).encode(), mtime=0))
        return payload
    raise RuntimeError(f"PVGIS kept rate-limiting {path.name}")


def hour_of_year(timestamp: str) -> int:
    """'20190305:1410' -> UTC hour index from 1 January 00:00."""
    stamp = pd.Timestamp(f"{timestamp[:4]}-{timestamp[4:6]}-{timestamp[6:8]} {timestamp[9:11]}:00")
    return int((stamp - pd.Timestamp(f"{stamp.year}-01-01")).total_seconds() // 3600)


def parse_hourly(payload: dict) -> pd.DataFrame:
    """Normalises one PVGIS response to hour_of_year 0..8759 with POA, temperature and wind."""
    rows = payload["outputs"]["hourly"]
    frame = pd.DataFrame(
        {
            "hour_of_year": [hour_of_year(row["time"]) for row in rows],
            "poa_w_m2": [row["Gb(i)"] + row["Gd(i)"] + row["Gr(i)"] for row in rows],
            "beam_w_m2": [row["Gb(i)"] for row in rows],
            "diffuse_w_m2": [row["Gd(i)"] for row in rows],
            "temp_c": [row["T2m"] for row in rows],
            "wind_m_s": [row["WS10m"] for row in rows],
        }
    )
    check_series(frame)
    return frame


def check_series(frame: pd.DataFrame) -> None:
    if len(frame) != HOURS:
        raise ValueError(f"expected {HOURS} rows, got {len(frame)}")
    if frame["hour_of_year"].tolist() != list(range(HOURS)):
        raise ValueError("hours are not a gap-free 0..8759 sequence")
    if not frame["temp_c"].between(-25, 40).all():
        raise ValueError("temperature outside the plausible range -25..40 °C")
    if not frame["poa_w_m2"].between(0, 1200).all():
        raise ValueError("irradiance outside the plausible range 0..1,200 W/m²")


def design_temperature(temp_c: pd.Series) -> float:
    """Lowest 48-hour rolling mean, rounded to 0.1 K."""
    return round(float(temp_c.rolling(48).mean().min()), 1)


def build_city_weather(city: City, payloads: dict[str, dict]) -> pd.DataFrame:
    east = parse_hourly(payloads["east"])
    west = parse_hourly(payloads["west"])
    horizontal = parse_hourly(payloads["horizontal"])
    return pd.DataFrame(
        {
            "city_id": city.id,
            "hour_of_year": east["hour_of_year"],
            "temp_c": east["temp_c"],
            "ghi_w_m2": horizontal["poa_w_m2"].round(2),
            "poa_east_w_m2": east["poa_w_m2"].round(2),
            "poa_west_w_m2": west["poa_w_m2"].round(2),
            "east_beam_w_m2": east["beam_w_m2"].round(2),
            "east_diffuse_w_m2": east["diffuse_w_m2"].round(2),
            "west_beam_w_m2": west["beam_w_m2"].round(2),
            "west_diffuse_w_m2": west["diffuse_w_m2"].round(2),
            "wind_m_s": east["wind_m_s"],
        }
    )


def main() -> int:
    session = requests.Session()
    weather_frames: list[pd.DataFrame] = []
    city_rows: list[dict[str, object]] = []
    for city in CITIES:
        payloads = {o.key: fetch(city, o, session) for o in ORIENTATIONS}
        weather = build_city_weather(city, payloads)
        weather_frames.append(weather)
        city_rows.append(
            {
                "id": city.id,
                "name": city.name,
                "lat": city.lat,
                "lon": city.lon,
                "design_temp_c": DIN_DESIGN_TEMP_C[city.name],
                "design_temp_source": DESIGN_TEMP_SOURCE,
            }
        )
        print(f"{city.name}: {len(weather)} h, θ_e,design {DIN_DESIGN_TEMP_C[city.name]} °C (lowest 2-day mean {WEATHER_YEAR}: {design_temperature(weather['temp_c'])} °C)")

    PROCESSED.mkdir(parents=True, exist_ok=True)
    pd.concat(weather_frames).to_csv(PROCESSED / "weather_hourly.csv", index=False)
    pd.DataFrame(city_rows).to_csv(PROCESSED / "cities.csv", index=False)
    return 0


if __name__ == "__main__":
    sys.exit(main())
