import numpy as np
import pandas as pd

import digitise_rb2 as d
from common import ROOT


def test_equally_spaced_run_skips_frame_lines():
    assert d.equally_spaced_run([441.5, 509.5, 687.5, 867.5, 1047.5, 1227.5, 1407.5, 1588.0, 1677.0]) == [509.5, 687.5, 867.5, 1047.5, 1227.5, 1407.5, 1588.0]


def test_centres_groups_adjacent_pixels():
    assert d.centres(np.array([10, 11, 12, 50, 51])) == [11.0, 50.5]


def test_weighted_spread_uses_degree_hours():
    digitised = pd.DataFrame({"bin_from_c": [0, 10], "spread_k": [6.0, 4.0], "flow_c": [40.0, 35.0], "return_c": [34.0, 31.0]})
    temps = np.array([0.5] * 3 + [10.5] * 9)  # degree-hours 3 × 14.5 vs 9 × 4.5
    w0, w1 = 3 * 14.5, 9 * 4.5
    assert d.weighted_spread(digitised, temps) == (6 * w0 + 4 * w1) / (w0 + w1)


def test_committed_digitisation_reproduces_the_documented_mean():
    digitised = pd.read_csv(ROOT / "data" / "references" / "rb2_abb36_digitised.csv")
    temps = pd.read_csv(ROOT / "data" / "references" / "rb2_hourly.csv")["temp_c"].to_numpy()
    assert (digitised["flow_c"] > digitised["return_c"]).all()
    assert abs(d.weighted_circuit_mean(digitised, temps) - d.DOCUMENTED_MEAN_C) < 0.5
    assert round(d.DOCUMENTED_MEAN_C + d.weighted_spread(digitised, temps) / 2, 1) == 38.7
