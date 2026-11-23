"""Builds normalised hourly profile shapes (each sums to 1 over 8,760 UTC hours) and
writes data/processed/profiles.csv with columns name, hour_of_year, value.

- g1_elec:      BDEW standard load profile G1 (commercial, weekdays 08–18) for 2019.
- dhw_office:   domestic hot water draw during weekday office hours, 07–18 local time.
- gko_heat_{c}: BDEW heat profile GKO (offices, banks, insurers) for city c, driven by
                that city's hourly temperature. Only used to cross-check the engine.

BDEW profiles are defined in German local time. All series in this project are UTC,
so local hours are shifted by one hour (CET = UTC+1); daylight saving time is ignored
(documented limitation: summer profiles are one hour early, irrelevant for annual sums).
"""

from __future__ import annotations

import sys
import warnings

import numpy as np
import pandas as pd

from common import CITIES, HOURS, PROCESSED, WEATHER_YEAR, slug

UTC_OFFSET_HOURS = 1
OFFICE_DHW_HOURS_LOCAL = range(7, 18)  # 07:00–18:00 local


def local_index() -> pd.DatetimeIndex:
    return pd.date_range(f"{WEATHER_YEAR}-01-01", periods=HOURS, freq="h")


def local_to_utc(values: np.ndarray) -> np.ndarray:
    """utc[h] = local[h + 1]: the UTC hour h is local hour h + 1 under CET."""
    return np.roll(values, -UTC_OFFSET_HOURS)


def utc_to_local(values: np.ndarray) -> np.ndarray:
    return np.roll(values, UTC_OFFSET_HOURS)


def normalise(values: np.ndarray) -> np.ndarray:
    total = float(values.sum())
    if total <= 0:
        raise ValueError("profile has no positive values")
    return values / total


def g1_shape() -> np.ndarray:
    from oemof.demand import bdew

    with warnings.catch_warnings():
        warnings.simplefilter("ignore", FutureWarning)
        quarter_hourly = bdew.ElecSlp(year=WEATHER_YEAR).get_scaled_power_profiles({"g1": 1.0})["g1"]
    hourly = quarter_hourly.resample("h").mean().to_numpy()
    if len(hourly) != HOURS:
        raise ValueError(f"G1 profile has {len(hourly)} hours")
    return normalise(local_to_utc(hourly))


def dhw_office_shape() -> np.ndarray:
    index = local_index()
    weekday = index.day_of_week < 5
    office_hour = np.isin(index.hour, list(OFFICE_DHW_HOURS_LOCAL))
    return normalise(local_to_utc((weekday & office_hour).astype(float)))


def gko_shape(temp_c_utc: np.ndarray) -> np.ndarray:
    from oemof.demand import bdew

    index = local_index()
    temperature = pd.Series(utc_to_local(temp_c_utc), index=index)
    profile = bdew.HeatBuilding(
        index,
        temperature=temperature,
        shlp_type="GKO",
        building_class=0,
        wind_class=0,
        annual_heat_demand=1.0,
        name="GKO",
        ww_incl=True,
    ).get_bdew_profile()
    return normalise(local_to_utc(profile.to_numpy()))


def long_format(name: str, values: np.ndarray) -> pd.DataFrame:
    return pd.DataFrame({"name": name, "hour_of_year": np.arange(HOURS), "value": values})


def main() -> int:
    weather = pd.read_csv(PROCESSED / "weather_hourly.csv")
    frames = [long_format("g1_elec", g1_shape()), long_format("dhw_office", dhw_office_shape())]
    for city in CITIES:
        temp = weather.loc[weather["city_id"] == city.id].sort_values("hour_of_year")["temp_c"].to_numpy()
        frames.append(long_format(f"gko_heat_{slug(city.name)}", gko_shape(temp)))
    profiles = pd.concat(frames)
    profiles.to_csv(PROCESSED / "profiles.csv", index=False, float_format="%.10g")
    print(f"wrote {profiles['name'].nunique()} profiles, {len(profiles)} rows")
    return 0


if __name__ == "__main__":
    sys.exit(main())
