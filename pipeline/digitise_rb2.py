"""Digitises Abbildung 36 of the Fraunhofer ISE "WPsmart im Bestand" final report (PDF p. 218):
daily flow (orange) and return (blue) temperature of the ID 350 heat pump in space-heating mode
over outdoor air temperature. Writes data/references/rb2_abb36_digitised.csv.

Why: the report's "T_WP_Heizkreis (mittel)" = 35.8 °C is the energy-weighted mean of flow AND
return (appendix legend, PDF p. 144), but the engine's COP needs the flow (condenser outlet)
temperature. The report gives ID 350's flow temperature only in this figure. Digitising a plot is
an approximation of the source; it is disclosed in the reference file and the final report.

Method (fixed before looking at the RB2 result):
1. Render the page at 300 dpi with pdftoppm (poppler), parse the PPM.
2. Calibrate axes from the figure itself: x from the tick marks (−15…+15 °C), y from the
   horizontal gridlines (20…65 °C in 5 K steps); both fitted linearly.
3. Classify pixels by colour: orange = flow, blue = return (the dashed trend line is navy and
   excluded). Hollow and filled markers count alike.
4. Per 1 K bin of outdoor temperature: median flow and median return of the marker pixels.
5. Spread = flow − return per bin. Weighted mean spread uses the same degree-hour weights the
   RB2 evaluator uses (base 15 °C, RB2 period temperature from rb2_hourly.csv).
Flow temperature input = documented mean 35.8 °C + weighted spread ÷ 2.

Requires `pdftoppm` (poppler) on PATH. The report PDF is cached in data/raw/references (git-ignored).
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

import numpy as np
import pandas as pd
import requests

from common import ROOT

REPORT_URL = "https://wp-monitoring.ise.fraunhofer.de/wpqs-im-bestand/download/Berichte/BMWi-03ET1272A-WPsmart_im_Bestand-Schlussbericht.pdf"
CACHE = ROOT / "data" / "raw" / "references"
PDF = CACHE / "wpsmart_schlussbericht.pdf"
PAGE = 218
DPI = 300
OUT = ROOT / "data" / "references" / "rb2_abb36_digitised.csv"

DOCUMENTED_MEAN_C = 35.8  # T_WP_Heizkreis (mittel), ID 350, PDF p. 217
HEATING_LIMIT_C = 15.0  # same degree-hour base as the RB2 evaluator
X_TICKS_C = [-15, -10, -5, 0, 5, 10, 15]
Y_GRID_C = [20, 25, 30, 35, 40, 45, 50, 55, 60, 65]


def read_ppm(path: Path) -> np.ndarray:
    raw = path.read_bytes()
    parts = raw.split(maxsplit=4)
    width, height = int(parts[1]), int(parts[2])
    return np.frombuffer(parts[4], np.uint8).reshape(height, width, 3).astype(int)


def render_page() -> np.ndarray:
    if not PDF.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        response = requests.get(REPORT_URL, timeout=180)
        response.raise_for_status()
        PDF.write_bytes(response.content)
    prefix = CACHE / "wpsmart_p218"
    subprocess.run(["pdftoppm", "-f", str(PAGE), "-l", str(PAGE), "-r", str(DPI), str(PDF), str(prefix)], check=True)
    return read_ppm(next(CACHE.glob("wpsmart_p218*.ppm")))


def centres(indices: np.ndarray) -> list[float]:
    """Groups adjacent pixel indices and returns each group's centre."""
    groups: list[list[int]] = []
    for i in indices.tolist():
        if groups and i - groups[-1][-1] <= 2:
            groups[-1].append(i)
        else:
            groups.append([i])
    return [float(np.mean(g)) for g in groups]


def equally_spaced_run(positions: list[float], tolerance: float = 3.0) -> list[float]:
    """Longest run of consecutive positions with a constant gap: the axis ticks, not frame lines."""
    best: list[float] = positions[:1]
    for start in range(len(positions) - 1):
        gap = positions[start + 1] - positions[start]
        run = positions[start : start + 2]
        for p in positions[start + 2 :]:
            if abs(p - run[-1] - gap) <= tolerance:
                run.append(p)
            else:
                break
        if len(run) > len(best):
            best = run
    return best


def colour_masks(img: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    r, g, b = img[..., 0], img[..., 1], img[..., 2]
    orange = (r > 200) & (g > 80) & (g < 170) & (b < 90)
    blue = (b > 170) & (r < 150) & (g > 100) & (g < 200) & (b - r > 60)
    grey = (abs(r - g) < 8) & (abs(g - b) < 8) & (r > 150) & (r < 235)
    dark = (r < 200) & (abs(r - g) < 12) & (abs(g - b) < 12)
    return orange, blue, grey, dark


def calibrate(orange: np.ndarray, blue: np.ndarray, grey: np.ndarray, dark: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Linear pixel→°C maps for x and y, from tick marks and gridlines detected in the figure."""
    ys, xs = np.nonzero(orange | blue)
    axis_row = ys.max() + 1
    ticks = centres(np.nonzero(dark[axis_row + 2 : axis_row + 20, :].sum(0) > 8)[0])
    ticks = equally_spaced_run(ticks)
    if len(ticks) != len(X_TICKS_C):
        raise ValueError(f"found {len(ticks)} equally spaced x ticks, expected {len(X_TICKS_C)}")
    x_fit = np.polyfit(ticks, X_TICKS_C, 1)

    span = xs.max() - xs.min()
    rows = centres(np.nonzero(grey[:, xs.min() : xs.max()].sum(1) > 0.3 * span)[0])
    rows = [y for y in rows if ys.min() - 120 < y <= axis_row + 3]
    # Gridlines are 5 K apart; assign each detected line its value from the bottom (20 °C) up.
    step = np.median(np.diff(rows))
    values = [20 + 5 * round((rows[-1] - y) / step) for y in rows]
    y_fit = np.polyfit(rows, values, 1)
    residual = np.abs(np.polyval(y_fit, rows) - values).max()
    if residual > 0.3:
        raise ValueError(f"gridline fit residual {residual:.2f} K")
    return x_fit, y_fit


def digitise() -> pd.DataFrame:
    img = render_page()
    orange, blue, grey, dark = colour_masks(img)
    x_fit, y_fit = calibrate(orange, blue, grey, dark)
    rows = []
    for name, mask in (("flow", orange), ("return", blue)):
        ys, xs = np.nonzero(mask)
        rows.append(pd.DataFrame({"series": name, "outdoor_c": np.polyval(x_fit, xs), "temp_c": np.polyval(y_fit, ys)}))
    pixels = pd.concat(rows)
    pixels["bin_c"] = np.floor(pixels["outdoor_c"]).astype(int)
    binned = pixels.groupby(["bin_c", "series"])["temp_c"].agg(["median", "size"]).unstack("series")
    out = pd.DataFrame(
        {
            "bin_from_c": binned.index,
            "flow_c": binned[("median", "flow")].round(2),
            "return_c": binned[("median", "return")].round(2),
            "flow_pixels": binned[("size", "flow")],
            "return_pixels": binned[("size", "return")],
        }
    ).dropna()
    out["spread_k"] = (out["flow_c"] - out["return_c"]).round(2)
    return out.reset_index(drop=True)


def degree_hour_weights(digitised: pd.DataFrame, hourly_temp: np.ndarray) -> pd.Series:
    """Degree-hours (base 15 °C) of the RB2 climate falling in each digitised 1 K bin."""
    degree_hours = np.maximum(0.0, HEATING_LIMIT_C - hourly_temp)
    per_bin = pd.Series(degree_hours).groupby(np.floor(hourly_temp).astype(int)).sum()
    w = digitised["bin_from_c"].map(per_bin).fillna(0.0)
    if w.sum() <= 0:
        raise ValueError("no degree-hours in the digitised temperature range")
    return w


def weighted_spread(digitised: pd.DataFrame, hourly_temp: np.ndarray) -> float:
    w = degree_hour_weights(digitised, hourly_temp)
    return float((digitised["spread_k"] * w).sum() / w.sum())


def weighted_circuit_mean(digitised: pd.DataFrame, hourly_temp: np.ndarray) -> float:
    """Check value: weighted mean of (flow + return) ÷ 2, comparable with the documented 35.8 °C."""
    w = degree_hour_weights(digitised, hourly_temp)
    return float((((digitised["flow_c"] + digitised["return_c"]) / 2) * w).sum() / w.sum())


def main() -> int:
    digitised = digitise()
    digitised.to_csv(OUT, index=False)
    temp = pd.read_csv(ROOT / "data" / "references" / "rb2_hourly.csv")["temp_c"].to_numpy()
    spread = weighted_spread(digitised, temp)
    print(digitised.to_string(index=False))
    check = weighted_circuit_mean(digitised, temp)
    print(f"check: digitised weighted circuit mean {check:.2f} °C vs documented {DOCUMENTED_MEAN_C} °C")
    print(f"degree-hour weighted spread {spread:.2f} K → flow temperature {DOCUMENTED_MEAN_C + spread / 2:.2f} °C")
    return 0


if __name__ == "__main__":
    sys.exit(main())
