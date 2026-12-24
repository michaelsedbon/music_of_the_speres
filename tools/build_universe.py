#!/usr/bin/env python3
"""Rebuild data/galaxies.js and data/planets.js from open catalogues.

Usage:  python3 tools/build_universe.py [cache folder]

Clones the catalogues (all on GitHub) into the cache folder if they are not there:
  mattiaverga/OpenNGC                               galaxies              CC BY-SA 4.0
  apace7/local_volume_database                      nearby distances      CC0
  kbarbary/sfddata                                  Milky Way dust map    Schlegel et al. 1998
  datasets/exoplanets                               NASA Exoplanet Archive table
  OpenExoplanetCatalogue/open_exoplanet_catalogue   orbits, Solar System  MIT
Needs: numpy scipy scikit-learn astropy sfdmap2 pyyaml
"""
import csv, glob, json, math, os, re, subprocess, sys
import xml.etree.ElementTree as ET
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "..", "data")
C = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "..", ".cache"); os.makedirs(C, exist_ok=True)
SRC = {"OpenNGC": "mattiaverga/OpenNGC", "lvdb": "apace7/local_volume_database", "sfddata": "kbarbary/sfddata",
       "nasa_dh": "datasets/exoplanets", "open_exoplanet_catalogue": "OpenExoplanetCatalogue/open_exoplanet_catalogue"}
ver = {}
for d, r in SRC.items():
    p = os.path.join(C, d)
    if not os.path.isdir(p): subprocess.check_call(["git", "clone", "-q", "--depth", "1", "https://github.com/" + r, p])
    ver[d] = subprocess.check_output(["git", "-C", p, "log", "-1", "--format=%cs"], text=True).strip()
print(ver)
num = lambda s: float(s) if s not in ("", None) else np.nan
H0, CKMS = 70.0, 299792.458

def groups(X, seed=1, kmax=9):
    """Standardise, project to 3D (PCA) and split into k-means groups, k chosen by silhouette."""
    mu, sd = X.mean(0), X.std(0); Z = np.clip((X - mu) / sd, -3.5, 3.5)
    U, S, Vt = np.linalg.svd(Z - Z.mean(0), full_matrices=False); P = (Z - Z.mean(0)) @ Vt[:3].T
    rs = np.random.RandomState(seed); best = None
    for k in range(5, kmax + 1):
        km = KMeans(k, n_init=10, random_state=seed).fit(Z)
        s = silhouette_score(Z, km.labels_, sample_size=5000, random_state=seed); print("  k", k, "silhouette", round(s, 3))
        if best is None or s > best[0]: best = (s, k, km.labels_)
    ev = S**2 / (S**2).sum(); print("  variance kept in 3D", round(ev[:3].sum(), 3), "k", best[1])
    return mu, sd, P, best[2], float(best[0]), float(ev[:3].sum())

def names(stats, proto):
    """Name each group after the closest prototype (medians of the group's features)."""
    from scipy.optimize import linear_sum_assignment
    A = np.array([s[2:6] for s in stats], float); Pm = np.array([q[1] for q in proto], float); sc = Pm.std(0)
    cost = np.linalg.norm((A[:, None] - Pm[None]) / sc, axis=2); i, j = linear_sum_assignment(cost); out = ["Group %d" % (k + 1) for k in range(len(stats))]
    for a, b in zip(i, j): out[a] = proto[b][0]
    return out

r1 = lambda a, n: [None if not np.isfinite(v) else round(float(v), n) for v in a]

# ------------------------------------------------------------------ galaxies
TT = {"E": -5, "E?": -5, "E-S0": -3, "S0": -2, "S0-a": 0, "Sa": 1, "Sab": 2, "Sb": 3, "Sbc": 4, "Sc": 5, "Scd": 6, "Sd": 7, "Sdm": 8, "Sm": 9, "I": 10, "IB": 10, "IAB": 10}
def hubble(h):
    if h in TT: return TT[h], 0
    for pre, b in (("SAB", 1), ("SB", 2)):
        if h.startswith(pre) and "S" + h[len(pre):] in TT: return TT["S" + h[len(pre):]], b
    return np.nan, 0
def hms(s): a, b, c = map(float, s.split(":")); return 15 * (a + b / 60 + c / 3600)
def dms(s): g = -1 if s[0] == "-" else 1; a, b, c = map(float, s.lstrip("+-").split(":")); return g * (a + b / 60 + c / 3600)
def unit(ra, de): ra, de = np.radians(ra), np.radians(de); return np.stack([np.cos(de) * np.cos(ra), np.cos(de) * np.sin(ra), np.sin(de)], -1)

G = []
for f in ("NGC.csv", "addendum.csv"):
    for r in csv.DictReader(open(os.path.join(C, "OpenNGC/database_files", f)), delimiter=";"):
        if r["Type"] != "G" or not r["RA"]: continue
        t, b = hubble(r["Hubble"]); n = r["Name"]
        m = re.match(r"(NGC|IC)0*(\d+)(.*)", n); n = (m[1] + " " + m[2] + m[3]) if m else n
        nm = r["Common names"].split(",")[0]
        G.append(dict(id=n.replace(" ", ""), n=n, m="M" + str(int(r["M"])) if r["M"] else "", nm=nm, ra=hms(r["RA"]), de=dms(r["Dec"]), con=r["Const"],
            T=t, bar=b, h=r["Hubble"], B=num(r["B-Mag"]), K=num(r["K-Mag"]), maj=num(r["MajAx"]), mi=num(r["MinAx"]), pa=num(r["PosAng"]), sb=num(r["SurfBr"]), z=num(r["Redshift"]), d=np.nan, ds=""))
print(len(G), "galaxies in OpenNGC")
# measured distances from the Local Volume Database
import yaml
L = []
for f in glob.glob(os.path.join(C, "lvdb/data_input/*.yaml")):
    try: y = yaml.safe_load(open(f))
    except yaml.YAMLError: continue
    dm = (y.get("distance") or {}).get("distance_modulus"); nd = y.get("name_discovery") or {}
    if dm is None or (y.get("table") not in ("misc",) and not str(y.get("table")).startswith("dwarf")) or nd.get("confirmed_galaxy", 1) == 0 or nd.get("confirmed_real", 1) == 0: continue
    s = y.get("structure") or {}; mv = (y.get("m_v") or {}).get("apparent_magnitude_v")
    L.append(dict(key=y["key"], name=nd.get("name", y["key"]), ra=y["location"]["ra"], de=y["location"]["dec"], d=10**(dm / 5 - 5), mv=mv, rh=s["rhalf"] / (60 if str(s.get("spatial_units", "arcmin")).startswith("arcsec") else 1) if s.get("rhalf") else None, el=s.get("ellipticity"), pa=s.get("position_angle"), tab=y["table"]))
U = unit([g["ra"] for g in G], [g["de"] for g in G]); tree = cKDTree(U); gl = np.array([[g["ra"], g["de"]] for g in G])
from astropy.coordinates import SkyCoord
import astropy.units as u
gc = SkyCoord(gl[:, 0] * u.deg, gl[:, 1] * u.deg).galactic; l, b = np.radians(gc.l.deg), np.radians(gc.b.deg)
vh = np.array([g["z"] for g in G]) * CKMS; vlg = vh - 79 * np.cos(l) * np.cos(b) + 296 * np.sin(l) * np.cos(b) - 36 * np.sin(b)
m87 = unit(187.706, 12.391); sepV = np.degrees(np.arccos(np.clip(U @ m87, -1, 1)))
used, extra, drop = 0, [], []
for e in L:
    q, i = tree.query(unit(e["ra"], e["de"])); g = G[i]; sep = math.degrees(q) * 60
    if sep < max(0.7, 0.3 * (g["maj"] if g["maj"] == g["maj"] else 0)):
        # keep a measured distance unless it contradicts the recession speed badly
        if e["d"] > 3 and vlg[i] == vlg[i] and abs(vlg[i] / H0 - e["d"]) > max(4, 0.5 * e["d"]): drop.append((g["n"], round(e["d"], 1), round(vlg[i] / H0, 1))); continue
        if e["d"] > 3 and sepV[i] < 12: drop.append((g["n"], "near Virgo")); continue
        g["d"], g["ds"] = e["d"], "m"; used += 1
    elif e["d"] < 4 and e["tab"].startswith("dwarf") and e["mv"] is not None and e["rh"] and e["mv"] - 5 * math.log10(e["d"] * 1e5) < -7: extra.append(e)
print("measured distances used", used, "extra dwarfs within 4 Mpc", len(extra), "rejected", drop)
# recession-speed distances for the rest
virgo = (sepV < 6) & (vlg > -600) & (vlg < 2400)
for i, g in enumerate(G):
    if g["ds"] == "m" or not np.isfinite(vlg[i]): continue
    if virgo[i]: g["d"], g["ds"] = 16.5, "V"           # Virgo cluster distance, Mei et al. 2007
    elif vlg[i] > 150: g["d"], g["ds"] = vlg[i] / H0, "z"
# dust
import sfdmap2.sfdmap as sfd
dust = sfd.SFDMap(os.path.join(C, "sfddata"), scaling=1.0); ebv = dust.ebv(gl[:, 0], gl[:, 1])
for i, g in enumerate(G):  # very large galaxies show up in the dust map themselves: take the dust around them instead
    if g["maj"] > 20:
        a = np.radians(np.arange(0, 360, 30)); rr = 0.9 * g["maj"] / 60; de = np.clip(g["de"] + rr * np.sin(a), -89.9, 89.9)
        ebv[i] = np.median(dust.ebv((g["ra"] + rr * np.cos(a) / np.cos(np.radians(de))) % 360, de))
AB, AK = 3.626 * ebv, 0.302 * ebv  # Schlafly & Finkbeiner 2011 coefficients
D = np.array([g["d"] for g in G]); B = np.array([g["B"] for g in G]) - AB; K = np.array([g["K"] for g in G]) - AK
DM = 5 * np.log10(D) + 25; MB = B - DM; BK = B - K; bad = AB > 2; BK[bad] = np.nan; MB[bad] = np.nan
kpc = np.array([g["maj"] for g in G]) / 60 * np.pi / 180 * D * 1000; SB = np.array([g["sb"] for g in G]) - AB; SB[bad] = np.nan
MB[(MB < -25) | (MB > -8)] = np.nan; BK[(BK < 0) | (BK > 7)] = np.nan; kpc[(kpc < 0.2) | (kpc > 300)] = np.nan
T = np.array([g["T"] for g in G], float); ba = np.array([g["mi"] / g["maj"] for g in G]); pa = np.array([g["pa"] for g in G])
# clusters look stretched along the line of sight because their members move fast inside them.
# Find groups (friends of friends) and squeeze that stretch to the group's width on the sky.
z_ok = np.isfinite(D); ix = np.flatnonzero(z_ok); isz = np.array([g["ds"] in "zV" and g["ds"] != "" for g in G])
tr = cKDTree(U[ix]); ds = D[ix]; I, J = [], []
for a, nb in enumerate(tr.query_ball_point(U[ix], np.minimum(0.5, 0.9 / ds))):
    for c in nb:
        if c > a and abs(ds[a] - ds[c]) * H0 < 500:
            dm = (ds[a] + ds[c]) / 2
            if dm * np.linalg.norm(U[ix[a]] - U[ix[c]]) < 0.45 * max(1, (dm / 40)**0.6): I.append(a); J.append(c)
ng, lab = connected_components(coo_matrix((np.ones(len(I)), (I, J)), shape=(len(ix),) * 2), directed=False)
D2 = D.copy(); gid = np.full(len(G), -1); sizes = np.bincount(lab); k = 0; rng = np.random.RandomState(4)
for q in np.flatnonzero(sizes >= 3):
    mem = ix[lab == q]; gid[mem] = k; k += 1; mz = mem[isz[mem]]
    if len(mz) < 3: continue
    d0 = np.median(D[mz]); v = virgo[mz].mean() > 0.5
    spread = np.array([D[i] for i in mz]) - d0
    if v: spread = vlg[mz] / H0 - np.median(vlg[mz] / H0)
    c = U[mz].mean(0); c /= np.linalg.norm(c); perp = d0 * np.linalg.norm(U[mz] - c, axis=1); s_t = np.sqrt((perp**2).mean() / 2); s_r = spread.std()
    D2[mz] = d0 + spread * (min(1, s_t / s_r) if s_r > 0 else 1)
rest = virgo & (gid < 0) & np.array([g["ds"] == "V" for g in G]); D2[rest] = 16.5 + np.clip((vlg[rest] - 1050) / 700, -1.5, 1.5)
X = U * D2[:, None]; print("groups of 3 or more:", k, "largest", sizes.max(), "members")
F = np.stack([T, BK, MB, np.log10(kpc)], 1); ok = np.isfinite(F).all(1) & z_ok; print("fully measured", ok.sum())
mu, sd, P, lb, sil, ev = groups(F[ok])
stats = []
for q in range(lb.max() + 1):
    m = F[ok][lb == q]; stats.append((q, len(m), *np.round(np.median(m, 0), 2))); print("  group", stats[-1], [G[i]["n"] for i in np.flatnonzero(ok)[lb == q][:4]])
S = np.full(len(G), -1); S[ok] = lb; PP = np.full((len(G), 3), np.nan); PP[ok] = P
gal = dict(id=[g["id"] for g in G], n=[g["n"] for g in G], m=[g["m"] for g in G], nm=[g["nm"] for g in G], con=[g["con"] for g in G], h=[g["h"] for g in G],
    ra=r1(gl[:, 0], 4), de=r1(gl[:, 1], 4), maj=r1([g["maj"] for g in G], 2), z=r1([g["z"] for g in G], 6), d=r1(D2, 3), ds=[g["ds"] for g in G], x=r1(X[:, 0], 3), y=r1(X[:, 1], 3), zz=r1(X[:, 2], 3),
    T=r1(T, 0), bar=[g["bar"] for g in G], BK=r1(BK, 2), MB=r1(MB, 2), kpc=r1(kpc, 1), SB=r1(SB, 2), ba=r1(ba, 2), pa=r1(pa, 0), g=[int(v) for v in gid], c=[int(v) for v in S], p=[r1(PP[:, a], 3) for a in range(3)])
def push(**kw):
    for key in gal:
        if key == "p": [a.append(None) for a in gal["p"]]
        else: gal[key].append(kw.get(key, "" if key in ("m", "nm", "con", "h") else -1 if key in ("g", "c") else 0 if key == "bar" else None))
for e in sorted(extra, key=lambda e: e["d"]):
    x = unit(e["ra"], e["de"]) * e["d"]; Mv = e["mv"] - 5 * math.log10(e["d"] * 1e5)
    push(id="LV:" + e["key"], n=e["name"], ra=round(e["ra"], 4), de=round(e["de"], 4), maj=round(4 * e["rh"], 2), d=round(e["d"], 3), ds="m", x=round(x[0], 3), y=round(x[1], 3), zz=round(x[2], 3), kpc=round(4 * e["rh"] / 60 * math.pi / 180 * e["d"] * 1000, 2), ba=round(1 - (e["el"] or 0), 2), pa=e["pa"] if e["pa"] is None else round(e["pa"]))
push(id="MW", n="Milky Way", nm="Our own galaxy", h="SBbc", T=4, bar=2, d=0, ds="m", x=0, y=0, zz=0)
meta = dict(nOpenNGC=len(G), nDist=int(z_ok.sum()), nFull=int(ok.sum()), k=int(lb.max() + 1), sil=round(sil, 3), ev=round(ev, 3), mu=r1(mu, 4), sd=r1(sd, 4), stats=[list(map(float, s)) for s in stats], measured=used, dwarfs=len(extra), date=ver["OpenNGC"], groups=int(k), names=names(stats, [("Giant ellipticals and lenticulars", (-3, 4.18, -20.8, 1.56)), ("Mid-size lenticulars", (0, 3.97, -19.5, 1.26)), ("Large spirals", (3, 3.79, -20.6, 1.53)), ("Blue late spirals", (5, 3.0, -19.7, 1.28)), ("Small and faint", (2, 3.05, -17.5, .86))]))
json.dump(dict(meta=meta, g=gal), open(os.path.join(C, "gal.json"), "w"))
open(os.path.join(OUT, "galaxies.js"), "w").write("// Generated by tools/build_universe.py from OpenNGC (CC BY-SA 4.0) and the Local Volume Database (CC0).\nwindow.GALAXIES=" + json.dumps(dict(meta=meta, g=gal), separators=(",", ":"), ensure_ascii=False) + ";\n")

# ------------------------------------------------------------------ planets
key = lambda s: s.replace(" ", "").lower(); O = {}; OS = {}
for f in glob.glob(os.path.join(C, "open_exoplanet_catalogue/systems/*.xml")):
    for p in ET.parse(f).getroot().iter("planet"):
        for n in p.findall("name"): O[key(n.text)] = p
R = [r for r in csv.DictReader(open(os.path.join(C, "nasa_dh/data/planets.csv")))]
Q = []; J2R, J2M = 11.209, 317.83
fx = lambda e, t: num(e.findtext(t) or "") if e is not None else np.nan
for r in R:
    o = O.get(key(r["planet"]))
    Q.append(dict(n=r["planet"], s=r["host_star"], P=num(r["orbital_period_days"]), a=num(r["orbit_semi_major_axis_au"]), R=num(r["radius_earths"]), M=num(r["mass_earths"]), Te=num(r["equilibrium_temperature_k"]), Ts=num(r["star_temperature_k"]), Ms=num(r["star_mass_suns"]), Rs=num(r["star_radius_suns"]), d=num(r["distance_parsecs"]), ra=num(r["ra_degrees"]), de=num(r["dec_degrees"]), yr=r["discovery_year"], me=r["discovery_method"],
        e=fx(o, "eccentricity"), w=fx(o, "periastron"), t0=fx(o, "transittime"), tp=fx(o, "periastrontime")))
sun = ET.parse(os.path.join(C, "open_exoplanet_catalogue/systems/Sun.xml")).getroot()
for o in sun.iter("planet"):
    nm = o.findtext("name")
    if nm == "Pluto": continue
    a = fx(o, "semimajoraxis"); w = fx(o, "periastron")
    Q.append(dict(n=nm, s="Sun", P=fx(o, "period"), a=a, R=fx(o, "radius") * J2R, M=fx(o, "mass") * J2M, Te=278.6 * (1 - 0.3)**0.25 / math.sqrt(a), Ts=5778, Ms=1, Rs=1, d=0, yr="", me="Known since antiquity" if nm not in ("Uranus", "Neptune") else "Telescope", e=fx(o, "eccentricity"), w=w, t0=np.nan, tp=np.nan, L=fx(o, "longitude")))
for q in Q:  # fill the orbit size from Kepler's third law where only the period is known, and the reverse
    if not np.isfinite(q["a"]) and np.isfinite(q["P"]) and np.isfinite(q["Ms"]): q["a"] = (q["Ms"] * (q["P"] / 365.25)**2)**(1 / 3); q["ak"] = 1
    if not np.isfinite(q["Te"]) and np.isfinite(q["a"]) and np.isfinite(q["Ts"]) and np.isfinite(q["Rs"]): q["Te"] = q["Ts"] * math.sqrt(q["Rs"] * 0.00465047 / (2 * q["a"])); q["tk"] = 1
F = np.array([[np.log10(q["R"]), np.log10(q["M"]), np.log10(q["P"]), np.log10(q["Te"])] for q in Q]); ok = np.isfinite(F).all(1); print(len(Q), "planets,", ok.sum(), "fully described")
mu, sd, Pp, lb, sil, ev = groups(F[ok], kmax=8); stats = []
for c in range(lb.max() + 1):
    m = 10**np.median(F[ok][lb == c], 0); stats.append((c, int((lb == c).sum()), *np.round(m, 2))); print("  group", stats[-1], [Q[i]["n"] for i in np.flatnonzero(ok)[lb == c][-4:]])
XYZ = np.array([unit(q["ra"], q["de"]) * q["d"] if "ra" in q else (0, 0, 0) for q in Q]); S = np.full(len(Q), -1); S[ok] = lb; PP = np.full((len(Q), 3), np.nan); PP[ok] = Pp
col = lambda k, n: r1([q.get(k, np.nan) for q in Q], n)
sig = lambda k, n=4: [None if not np.isfinite(q.get(k, np.nan)) else float(f"{q[k]:.{n}g}") for q in Q]
pl = dict(n=[q["n"] for q in Q], s=[q["s"] for q in Q], P=[None if not np.isfinite(q["P"]) else float(f'{q["P"]:.9g}') for q in Q], a=sig("a"), R=sig("R"), M=sig("M"), Te=col("Te", 0), Ts=col("Ts", 0), Ms=sig("Ms", 3), Rs=sig("Rs", 3), d=sig("d"), x=r1(XYZ[:, 0], 1), y=r1(XYZ[:, 1], 1), zz=r1(XYZ[:, 2], 1), yr=[q["yr"] for q in Q], me=[q["me"] for q in Q],
    e=sig("e", 3), w=col("w", 1), t0=col("t0", 4), tp=col("tp", 3), L=col("L", 2), ak=[q.get("ak", 0) for q in Q], tk=[q.get("tk", 0) for q in Q], c=[int(v) for v in S], p=[r1(PP[:, a], 3) for a in range(3)])
meta = dict(n=len(Q), nFull=int(ok.sum()), k=int(lb.max() + 1), sil=round(sil, 3), ev=round(ev, 3), mu=r1(mu, 4), sd=r1(sd, 4), stats=[list(map(float, s)) for s in stats], date=ver["nasa_dh"], oec=ver["open_exoplanet_catalogue"], names=names([(*s[:2], *np.log10(np.array(s[2:], float))) for s in stats], [(n, np.log10(v)) for n, v in [("Hot small worlds", (1.6, 3.5, 4.9, 1005)), ("Cooler small worlds", (2.6, 7.5, 21, 550)), ("Hot Jupiters", (12.8, 256, 3.9, 1375)), ("Warm giants", (12.9, 549, 299, 435)), ("Cold giants", (12.8, 1189, 2354, 155))]]))
open(os.path.join(OUT, "planets.js"), "w").write("// Generated by tools/build_universe.py from the NASA Exoplanet Archive and the Open Exoplanet Catalogue (MIT).\nwindow.PLANETS=" + json.dumps(dict(meta=meta, g=pl), separators=(",", ":"), ensure_ascii=False) + ";\n")
