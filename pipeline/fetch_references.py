"""Downloads (and caches) the PVGIS weather that the validation references need and writes
data/references/*_hourly.csv. Run after fetch_pvgis.py.

RB2 (Fraunhofer ISE WPsmart im Bestand, ID 350): the report anonymises the building's location,
so the climate is the mean hourly air temperature of the 8 portfolio cities over the
monitoring period 1 July 2018 – 30 June 2019 (8,760 h, UTC). Chosen before running the engine.

RB3 (Ertragsstudie 2020, PLZ region 60): in-plane irradiance and air temperature for
Frankfurt am Main city centre (50.1109, 8.6821), 30° tilt, south, calendar year 2020 (8,784 h).
"""

from __future__ import annotations

import sys

import pandas as pd
import requests

from common import CITIES, ROOT, slug
from fetch_pvgis import fetch_cached

RAW = ROOT / "data" / "raw" / "pvgis" / "references"
OUT = ROOT / "data" / "references"

RB3_SITE = {"lat": 50.1109, "lon": 8.6821, "angle": 30, "aspect": 0, "year": 2020}


def series_params(lat: float, lon: float, start: int, end: int, angle: int, aspect: int) -> dict[str, object]:
    return {
        "lat": lat,
        "lon": lon,
        "startyear": start,
        "endyear": end,
        "pvcalculation": 0,
        "angle": angle,
        "aspect": aspect,
        "raddatabase": "PVGIS-SARAH3",
        "components": 1,
        "outputformat": "json",
    }


def hourly_frame(payload: dict) -> pd.DataFrame:
    rows = payload["outputs"]["hourly"]
    return pd.DataFrame(
        {
            "time": pd.to_datetime([r["time"][:11] for r in rows], format="%Y%m%d:%H"),
            "poa_w_m2": [r["Gb(i)"] + r["Gd(i)"] + r["Gr(i)"] for r in rows],
            "beam_w_m2": [r["Gb(i)"] for r in rows],
            "diffuse_w_m2": [r["Gd(i)"] for r in rows],
            "wind_m_s": [r["WS10m"] for r in rows],
            "temp_c": [r["T2m"] for r in rows],
        }
    )


def rb2_climate(session: requests.Session) -> pd.DataFrame:
    frames = []
    for city in CITIES:
        payload = fetch_cached(series_params(city.lat, city.lon, 2018, 2019, 0, 0), RAW / f"{slug(city.name)}_horizontal_2018_2019.json.gz", session)
        frame = hourly_frame(payload)
        period = frame[(frame["time"] >= "2018-07-01") & (frame["time"] < "2019-07-01")]
        frames.append(period["temp_c"].to_numpy())
    if any(len(f) != 8760 for f in frames):
        raise ValueError("RB2 period must have 8,760 hours per city")
    mean = sum(frames) / len(frames)
    return pd.DataFrame({"hour": range(8760), "temp_c": mean.round(3)})


def rb3_weather(session: requests.Session) -> pd.DataFrame:
    s = RB3_SITE
    payload = fetch_cached(series_params(s["lat"], s["lon"], s["year"], s["year"], s["angle"], s["aspect"]), RAW / "rb3_frankfurt_30s_2020.json.gz", session)
    frame = hourly_frame(payload)
    if len(frame) != 8784:
        raise ValueError(f"2020 must have 8,784 hours, got {len(frame)}")
    return pd.DataFrame(
        {
            "hour": range(len(frame)),
            "poa_w_m2": frame["poa_w_m2"].round(2),
            "beam_w_m2": frame["beam_w_m2"].round(2),
            "diffuse_w_m2": frame["diffuse_w_m2"].round(2),
            "temp_c": frame["temp_c"],
            "wind_m_s": frame["wind_m_s"],
        }
    )


def main() -> int:
    session = requests.Session()
    OUT.mkdir(parents=True, exist_ok=True)
    rb2 = rb2_climate(session)
    rb2.to_csv(OUT / "rb2_hourly.csv", index=False)
    rb3 = rb3_weather(session)
    rb3.to_csv(OUT / "rb3_hourly.csv", index=False)
    print(f"RB2: {len(rb2)} h, mean {rb2['temp_c'].mean():.2f} °C; RB3: {len(rb3)} h, POA {rb3['poa_w_m2'].sum() / 1000:.1f} kWh/m²")
    return 0


if __name__ == "__main__":
    sys.exit(main())
