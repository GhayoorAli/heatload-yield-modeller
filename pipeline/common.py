"""Shared constants for the data pipeline: cities, weather year, paths."""

from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_PVGIS = ROOT / "data" / "raw" / "pvgis"
PROCESSED = ROOT / "data" / "processed"

# One non-leap year so every series has exactly 8,760 hours (brief section 6.2).
WEATHER_YEAR = 2019
HOURS = 8760


@dataclass(frozen=True)
class City:
    id: int
    name: str
    lat: float
    lon: float


# Coordinates from the build brief, section 6.3.
CITIES: tuple[City, ...] = (
    City(1, "Frankfurt", 50.11, 8.68),
    City(2, "Hamburg", 53.55, 9.99),
    City(3, "München", 48.14, 11.58),
    City(4, "Berlin", 52.52, 13.40),
    City(5, "Köln", 50.94, 6.96),
    City(6, "Stuttgart", 48.78, 9.18),
    City(7, "Leipzig", 51.34, 12.37),
    City(8, "Hannover", 52.37, 9.73),
)


@dataclass(frozen=True)
class Orientation:
    key: str
    angle: int
    aspect: int


# PVGIS aspect: 0 = south, 90 = west, -90 = east. East-west ballasted flat roof at 10° tilt,
# plus a horizontal plane whose POA equals global horizontal irradiance (GHI).
ORIENTATIONS: tuple[Orientation, ...] = (
    Orientation("east", 10, -90),
    Orientation("west", 10, 90),
    Orientation("horizontal", 0, 0),
)


def slug(name: str) -> str:
    """ASCII file-name slug: 'München' -> 'muenchen', 'Köln' -> 'koeln'."""
    table = str.maketrans({"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss"})
    return name.lower().translate(table)
