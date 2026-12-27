"""Ray-traces the black hole in the profile header into one looping film strip.

  pip install numpy pillow
  python scripts/blackhole.py          about half a minute, writes scripts/blackhole.webp

Every pixel is a light ray followed backwards through the curved space around a
non-rotating black hole (Schwarzschild metric, units where the horizon is at r = 1).
For a photon with angular momentum h the path obeys   a = -1.5 h^2 x / r^5.
The camera never moves, so the paths are traced once and only the glowing disk is
redrawn for each frame.
"""
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

W, H, SS = 540, 338, 2                 # frame size and supersampling
COLS, ROWS = 2, 32                     # film strip layout: 64 frames
BG = np.array([7, 12, 26], np.float32) / 255
CAM_R, INCL, ROLL, SPAN = 24.0, np.radians(81.5), np.radians(-13), 27.0
R_IN, R_OUT = 2.7, 10.8
OUT = Path(__file__).with_name("blackhole.webp")


def trace(rows):
    """Follow the rays of some image rows. Returns disk hits, capture mask and exit directions."""
    y, x = np.meshgrid(rows, np.arange(W * SS), indexing="ij")
    u = ((x + .5) / (W * SS) - .53) * SPAN
    v = -((y + .5) / (H * SS) - .5) * SPAN * H / W
    u, v = u * np.cos(ROLL) - v * np.sin(ROLL), u * np.sin(ROLL) + v * np.cos(ROLL)
    cam = CAM_R * np.array([0, np.cos(INCL), -np.sin(INCL)])
    fwd = -cam / CAM_R
    right = np.array([1.0, 0, 0])
    up = np.cross(fwd, right) * -1
    up = up if up[1] > 0 else -up
    d = fwd * CAM_R + u[..., None] * right + v[..., None] * up
    d = (d / np.linalg.norm(d, axis=-1, keepdims=True)).reshape(-1, 3)
    p = np.broadcast_to(cam, d.shape).copy()
    h2 = (np.cross(p, d) ** 2).sum(1)
    n = len(p)
    hits = np.zeros((n, 3, 3), np.float32)      # up to three crossings: radius, angle, Doppler factor
    count, caught, live = np.zeros(n, int), np.zeros(n, bool), np.arange(n)
    acc = lambda q, hh: -1.5 * hh[:, None] * q / ((q * q).sum(1) ** 2.5)[:, None]
    for _ in range(900):
        q, w, hh = p[live], d[live], h2[live]
        r = np.sqrt((q * q).sum(1))
        dt = np.clip(.07 * (r - .6), .012, .8)[:, None]
        w = w + acc(q, hh) * dt / 2
        q2 = q + w * dt
        w = w + acc(q2, hh) * dt / 2
        cross = (q[:, 1] * q2[:, 1] < 0)
        if cross.any():
            i = np.flatnonzero(cross)
            f = (q[i, 1] / (q[i, 1] - q2[i, 1]))[:, None]
            c = q[i] + (q2[i] - q[i]) * f
            rc = np.hypot(c[:, 0], c[:, 2])
            ok = (rc > R_IN) & (rc < R_OUT) & (count[live[i]] < 3)
            i, c, rc = i[ok], c[ok], rc[ok]
            g = live[i]
            # orbiting gas: gravitational redshift and Doppler shift along the ray
            beta = np.sqrt(.5 / np.maximum(rc - 1, .2))
            gas = np.stack([-c[:, 2], 0 * rc, c[:, 0]], 1) / rc[:, None]
            los = -(w[i] / np.linalg.norm(w[i], axis=1, keepdims=True) * gas).sum(1)
            shift = np.sqrt(1 - 1 / rc) * np.sqrt(1 - beta ** 2) / (1 - beta * los)
            hits[g, count[g]] = np.stack([rc, np.arctan2(c[:, 2], c[:, 0]), shift], 1)
            count[g] += 1
        p[live], d[live] = q2, w
        r2 = np.sqrt((q2 * q2).sum(1))
        fell = r2 < 1.03
        caught[live[fell]] = True
        live = live[~fell & ~((r2 > CAM_R * 1.3) & ((q2 * w).sum(1) > 0))]
        if not len(live):
            break
    caught[live] = True
    return hits, caught, (d / np.linalg.norm(d, axis=1, keepdims=True)).astype(np.float32)


# ---- glowing gas: many wave patterns, each turning a whole number of times per loop
rng = np.random.default_rng(328)
NR, NP, J = 420, 2048, 900
radii = np.linspace(R_IN, R_OUT, NR)
mode_r = R_IN + (R_OUT - R_IN) * rng.random(J) ** 1.2
mode_m = np.clip((rng.pareto(1.1, J) * 3 + 1).astype(int), 1, 70)
mode_n = np.round(mode_m * (mode_r / R_IN) ** -1.5 * 1.0)
mode_w = rng.uniform(.05, .32, J)
mode_a = rng.uniform(.5, 1, J) / mode_m ** .42
mode_p = rng.uniform(0, 2 * np.pi, J)
mode_s = rng.uniform(1.5, 4.5, J)


def gas(t):
    coef = np.zeros((NR, NP // 2 + 1), complex)
    dr = radii[:, None] - mode_r
    wave = mode_a * np.exp(-(dr / mode_w) ** 2 / 2) * np.exp(1j * (mode_p - 2 * np.pi * mode_n * t + mode_s * dr * np.sqrt(mode_m)))
    np.add.at(coef.T, mode_m, wave.T)
    tex = np.fft.irfft(coef, NP, axis=1) * NP / 2
    tex = np.exp(tex * .62)
    x = (radii - R_IN) / (R_OUT - R_IN)
    glow = (np.clip(x / .05, 0, 1) ** .8) * (radii / R_IN) ** -1.9 * np.clip((1 - x) / .45, 0, 1) ** 1.3
    return (tex * glow[:, None]).astype(np.float32)


def look(tex, r, a):
    fr = np.clip((r - R_IN) / (R_OUT - R_IN) * (NR - 1), 0, NR - 1.001)
    fa = (a / (2 * np.pi) % 1) * NP
    i, j = fr.astype(int), fa.astype(int)
    di, dj = fr - i, fa - j
    j0, j1 = j % NP, (j + 1) % NP
    return (tex[i, j0] * (1 - di) + tex[i + 1, j0] * di) * (1 - dj) + (tex[i, j1] * (1 - di) + tex[i + 1, j1] * di) * dj


STOPS = np.array([0, .16, .4, .66, .88, 1.0])
RAMP = np.array([[0, 0, 0], [70, 27, 8], [186, 104, 28], [238, 184, 84], [255, 230, 176], [255, 250, 238]], np.float32) / 255


def frame(args):
    k, hits, caught, sky = args
    tex = gas(k / (COLS * ROWS))
    light, clear = np.zeros(len(hits), np.float32), np.ones(len(hits), np.float32)
    for c in range(3):
        r, a, g = hits[:, c].T
        on = r > 0
        e = np.zeros(len(hits), np.float32)
        e[on] = look(tex, r[on], a[on]) * g[on] ** 2.6 * 1.9
        light += clear * e
        clear *= 1 - np.clip(e * 1.3, 0, .92)
    tone = 1 - np.exp(-light)
    rgb = np.stack([np.interp(tone, STOPS, RAMP[:, c]) for c in range(3)], 1).astype(np.float32)
    rgb += np.where(caught[:, None], 0, BG + sky) * clear[:, None]
    im = rgb.reshape(H * SS, W * SS, 3).reshape(H, SS, W, SS, 3).mean((1, 3))
    # bloom
    base = Image.fromarray((np.clip(im - BG, 0, 1) * 255).astype(np.uint8))
    for rad, amt in ((3, .22), (11, .22), (30, .20)):
        im = im + np.asarray(base.filter(ImageFilter.GaussianBlur(rad)), np.float32) / 255 * amt
    return (np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)


def stars(d):
    """A fixed random sky, looked up by the direction in which each ray escapes."""
    w, h = 4096, 2048
    r = np.random.default_rng(7)
    sky = np.zeros((h, w, 3), np.float32)
    n = 5200
    z, a = r.uniform(-1, 1, n), r.uniform(0, w, n)
    y = np.arccos(z) / np.pi * h
    mag = r.pareto(2.2, n) * .16 + .10
    tint = np.where(r.random((n, 1)) < .35, [1, .84, .6], [.78, .88, 1])
    for yy, xx, m, t in zip(y.astype(int), a.astype(int), np.minimum(mag, 1.1), tint):
        for oy in (-1, 0, 1):
            for ox in (-1, 0, 1):
                sky[np.clip(yy + oy, 0, h - 1), (xx + ox) % w] += m * t * np.exp(-(oy * oy + ox * ox) * 1.1)
    j = ((np.arctan2(d[:, 2], d[:, 0]) / (2 * np.pi)) % 1 * w).astype(int) % w
    i = np.clip((np.arccos(np.clip(d[:, 1], -1, 1)) / np.pi * h).astype(int), 0, h - 1)
    return sky[i, j]


if __name__ == "__main__":
    only = int(sys.argv[1]) if len(sys.argv) > 1 else None      # draw a single test frame
    with ProcessPoolExecutor(8) as pool:
        parts = list(pool.map(trace, np.array_split(np.arange(H * SS), 24)))
        hits, caught, away = (np.concatenate([p[i] for p in parts]) for i in range(3))
        sky = np.where(caught[:, None], 0, stars(away)).astype(np.float32)
        if only is not None:
            Image.fromarray(frame((only, hits, caught, sky))).save(OUT.with_name("test.png"))
            sys.exit()
        strip = Image.new("RGB", (W * COLS, H * ROWS))
        for k, im in enumerate(pool.map(frame, ((k, hits, caught, sky) for k in range(COLS * ROWS)))):
            strip.paste(Image.fromarray(im), (k // ROWS * W, k % ROWS * H))
    strip.save(OUT, quality=58, method=6)
    print(OUT.name, round(OUT.stat().st_size / 1e6, 2), "MB")
