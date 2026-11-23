import gzip
import json

import numpy as np
import pandas as pd
import pytest

import build_profiles
import fetch_pvgis
import generate_buildings
from common import CITIES, HOURS, ORIENTATIONS, PROCESSED, slug


@pytest.fixture(scope="module")
def frankfurt_east() -> dict:
    path = fetch_pvgis.cache_path(CITIES[0], ORIENTATIONS[0])
    return json.loads(gzip.decompress(path.read_bytes()))


def test_hour_of_year_parses_utc_timestamps():
    assert fetch_pvgis.hour_of_year("20190101:0010") == 0
    assert fetch_pvgis.hour_of_year("20190102:0310") == 27
    assert fetch_pvgis.hour_of_year("20191231:2310") == 8759


def test_cached_response_parses_to_8760_gap_free_hours(frankfurt_east):
    frame = fetch_pvgis.parse_hourly(frankfurt_east)
    assert len(frame) == HOURS
    assert frame["hour_of_year"].tolist() == list(range(HOURS))


def test_poa_is_sum_of_beam_diffuse_and_reflected(frankfurt_east):
    frame = fetch_pvgis.parse_hourly(frankfurt_east)
    row = frankfurt_east["outputs"]["hourly"][4000]
    assert frame.loc[4000, "poa_w_m2"] == pytest.approx(row["Gb(i)"] + row["Gd(i)"] + row["Gr(i)"])


def test_check_series_rejects_implausible_temperature(frankfurt_east):
    frame = fetch_pvgis.parse_hourly(frankfurt_east)
    frame.loc[10, "temp_c"] = 55
    with pytest.raises(ValueError, match="temperature"):
        fetch_pvgis.check_series(frame)


def test_check_series_rejects_missing_hours(frankfurt_east):
    frame = fetch_pvgis.parse_hourly(frankfurt_east).drop(index=100)
    with pytest.raises(ValueError, match="8760"):
        fetch_pvgis.check_series(frame)


def test_design_temperature_is_lowest_two_day_mean():
    temps = pd.Series([5.0] * 100 + [-10.0] * 48 + [5.0] * 100)
    assert fetch_pvgis.design_temperature(temps) == -10.0


def test_processed_weather_has_8760_rows_per_city():
    weather = pd.read_csv(PROCESSED / "weather_hourly.csv")
    assert len(weather) == HOURS * len(CITIES)
    assert weather.groupby("city_id").size().eq(HOURS).all()
    assert weather[["ghi_w_m2", "poa_east_w_m2", "poa_west_w_m2"]].ge(0).all().all()


def test_profiles_are_normalised_to_one():
    profiles = pd.read_csv(PROCESSED / "profiles.csv")
    sums = profiles.groupby("name")["value"].sum()
    assert set(sums.index) >= {"g1_elec", "dhw_office", *(f"gko_heat_{slug(c.name)}" for c in CITIES)}
    assert np.allclose(sums.to_numpy(), 1.0, atol=1e-6)


def test_dhw_office_shape_is_zero_at_night_and_weekends():
    shape = build_profiles.dhw_office_shape()
    # 2019-01-05 is a Saturday: hours 96..119 local, shifted one hour to UTC.
    assert shape[95:119].sum() == 0
    # 2019-01-01 02:00 UTC is 03:00 local, outside office hours.
    assert shape[2] == 0
    assert shape[10] > 0


def test_local_to_utc_shifts_by_one_hour():
    local = np.arange(HOURS, dtype=float)
    assert build_profiles.local_to_utc(local)[0] == 1.0
    assert build_profiles.utc_to_local(build_profiles.local_to_utc(local)).tolist() == local.tolist()


def test_generator_is_deterministic():
    assert generate_buildings.generate() == generate_buildings.generate()


def test_generator_matches_committed_csv():
    committed = pd.read_csv(PROCESSED / "buildings.csv")
    assert committed["name"].tolist() == [b.name for b in generate_buildings.generate()]


def test_generator_rules_hold_for_all_40_buildings():
    buildings = generate_buildings.generate()
    assert len(buildings) == 40
    assert len({b.name for b in buildings}) == 40
    for b in buildings:
        assert 2_000 <= b.bgf_m2 <= 20_000
        assert 3 <= b.floors <= 10
        assert 1.5 <= b.aspect_ratio <= 2.5
        assert 0.3 <= b.window_ratio <= 0.5
        assert 0.5 <= b.air_change <= 1.0
        assert 0.88 <= b.boiler_efficiency <= 0.95
        assert 55 <= b.design_supply_temp_c <= 70
        assert 60 <= b.electricity_kwh_a / b.bgf_m2 <= 120
        assert 2 <= b.dhw_kwh_a / b.bgf_m2 <= 5
        assert b.heat_recovery == 0 or 0.6 <= b.heat_recovery <= 0.75


def test_every_city_has_one_building_per_band():
    buildings = generate_buildings.generate()
    for city in CITIES:
        bands = sorted(b.construction_band for b in buildings if b.city_id == city.id)
        assert bands == sorted(generate_buildings.BANDS)
