"""Genera posiciones solares de referencia con pvlib (algoritmo SPA del NREL)."""
import json, random
import pandas as pd, pvlib
random.seed(7)
places = [(36.53, -6.29), (40.42, -3.70), (64.15, -21.94), (-34.60, -58.38), (1.35, 103.82), (-54.80, -68.30), (78.22, 15.65)]
out = []
for lat, lon in places:
    for _ in range(40):
        t = pd.Timestamp("2024-01-01", tz="UTC") + pd.Timedelta(minutes=random.randrange(0, 60 * 24 * 365 * 6))
        p = pvlib.solarposition.spa_python(pd.DatetimeIndex([t]), lat, lon).iloc[0]
        out.append(dict(t=t.isoformat(), lat=lat, lon=lon, az=round(p.azimuth, 4), alt=round(p.apparent_elevation, 4)))
print(json.dumps(out, indent=0))
