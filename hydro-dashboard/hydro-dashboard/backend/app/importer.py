"""CSV / Excel import with validation.

Expected (long) format, one value per row.  Column names are case-insensitive
and accents/spaces are ignored; French aliases are accepted:

  palm | palmier        palm code, must already exist
  date | measured_at    ISO (2026-04-12 08:00) or day/month/year (12/04/2026 08:00)
  variable              variable code, must already exist
  value | valeur        decimal point or decimal comma
  depth_cm | profondeur optional, centimetres
  moment                optional (before, 2h, 24h ...)

Nothing here is specific to one project: only the aliases below would need to
change if the real files use other column names.
"""
import io
import re
import unicodedata
from datetime import datetime

import pandas as pd

ALIASES = {
    "palm": ("palm", "palmier", "palm_code", "pied", "unite_experimentale"),
    "date": ("date", "measured_at", "datetime", "date_heure", "horodatage"),
    "variable": ("variable", "variable_code", "parametre"),
    "value": ("value", "valeur"),
    "depth_cm": ("depth_cm", "depth", "profondeur", "profondeur_cm"),
    "moment": ("moment", "delai", "phase"),
}
REQUIRED = ("palm", "date", "variable", "value")


def _norm(name: str) -> str:
    s = unicodedata.normalize("NFKD", str(name)).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "_", s.lower()).strip("_")


def read_table(filename: str, content: bytes) -> pd.DataFrame:
    name = filename.lower()
    if name.endswith((".xlsx", ".xlsm")):
        df = pd.read_excel(io.BytesIO(content), dtype=str)
    elif name.endswith((".csv", ".txt")):
        text = content.decode("utf-8-sig", errors="replace")
        first = text.splitlines()[0] if text else ""
        sep = ";" if first.count(";") > first.count(",") else ","
        df = pd.read_csv(io.StringIO(text), sep=sep, dtype=str)
    else:
        raise ValueError("Format non pris en charge (utiliser .csv ou .xlsx)")
    df.columns = [_norm(c) for c in df.columns]
    rename = {}
    for std, names in ALIASES.items():
        for n in names:
            if n in df.columns and std not in rename.values():
                rename[n] = std
                break
    df = df.rename(columns=rename)
    missing = [c for c in REQUIRED if c not in df.columns]
    if missing:
        raise ValueError("Colonnes obligatoires manquantes : " + ", ".join(missing))
    return df


def parse_number(s):
    if s is None or (isinstance(s, float) and pd.isna(s)):
        return None
    s = str(s).strip().replace(" ", "").replace(" ", "")
    if s == "" or s.lower() in ("na", "nan", "n/a", "-", "null"):
        return None
    if "," in s and "." not in s:
        s = s.replace(",", ".")
    try:
        return float(s)
    except ValueError:
        return None


def parse_date(s):
    s = str(s).strip()
    if not s or s.lower() == "nan":
        return None
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%Y-%m-%dT%H:%M:%S",
                "%Y-%m-%dT%H:%M", "%Y-%m-%d", "%d/%m/%Y %H:%M:%S",
                "%d/%m/%Y %H:%M", "%d/%m/%Y"):
        try:
            return datetime.strptime(s, fmt)
        except ValueError:
            continue
    return None
