"""Draws every image used in the profile README, in a dark and a light version.

  python scripts/build.py             redraw everything
  python scripts/build.py --activity  redraw only the contribution graph (used by the workflow)

Needs GITHUB_TOKEN (or a saved calendar passed with --calendar FILE) for the graph.
Standard library only.
"""
import json, os, sys, urllib.request
from datetime import date
from html import escape
from pathlib import Path

USER = "zunayed328"
OUT = Path(__file__).resolve().parent.parent / "assets"
SANS = "'Segoe UI',-apple-system,BlinkMacSystemFont,'Noto Sans',Helvetica,Arial,sans-serif"
MONO = "ui-monospace,SFMono-Regular,Consolas,'Liberation Mono',Menlo,monospace"

# Navy and gold, after the "cividis" colour map: serious, and readable with colour blindness.
THEMES = {
    "dark": dict(bg="#0A1224", panel="#0F1A31", line="#263858", text="#F4F1E8", mute="#A3B0C8",
                 gold="#E5BE5C", steel="#7FA9DE", chip="#1B2A48", on="#0A1224", fill="#E5BE5C",
                 heat=["#1A2743", "#3B5484", "#7D8190", "#B9A96A", "#F2D163"]),
    "light": dict(bg="#FFFFFF", panel="#F7F9FC", line="#CDD6E4", text="#12233F", mute="#51607A",
                  gold="#94690A", steel="#2C5C9F", chip="#E5EBF5", on="#FFFFFF", fill="#13294F",
                  heat=["#E7ECF3", "#DCC777", "#A49A74", "#566A8C", "#13294F"]),
}

BASE_CSS = """
@keyframes in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes flow{to{stroke-dashoffset:-1000}}
@keyframes pulse{0%,100%{opacity:.35}50%{opacity:1}}
@keyframes blink{0%,49%{opacity:1}50%,100%{opacity:0}}
@keyframes spin{to{transform:rotate(360deg)}}
.in{animation:in .7s ease-out both}
"""
STILL = "@media (prefers-reduced-motion:reduce){*{animation:none!important}}"


def svg(w, h, title, body, css=""):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" '
            f'role="img" aria-label="{escape(title, quote=True)}"><title>{escape(title)}</title>'
            f'<style>{BASE_CSS}{css}{STILL}</style>{body}</svg>\n')


def text(x, y, s, size, fill, weight=400, font=SANS, extra=""):
    return (f'<text x="{x}" y="{y}" font-family="{font}" font-size="{size}" font-weight="{weight}" '
            f'fill="{fill}" {extra}>{escape(s)}</text>')


def width(s, size):
    """Close enough text width for sizing chips (sans, medium weight)."""
    return sum(.30 if c in "iljtfrI.,' -/" else .86 if c in "mwMW" else .67 if c.isupper() else .55 for c in s) * size


def chips(items, x, y, max_x, t, size=12.5, gap=7):
    out, cx, h = [], x, 25
    for s in items:
        w = round(width(s, size) + 20)
        if cx + w > max_x:
            cx, y = x, y + h + gap
        out.append(f'<rect x="{cx}" y="{y}" width="{w}" height="{h}" rx="6" fill="{t["chip"]}"/>'
                   + text(cx + w / 2, y + 17, s, size, t["text"], 500, extra='text-anchor="middle"'))
        cx += w + gap
    return "".join(out), y + h


# ---------------------------------------------------------------- header
PHRASES = ["Federated learning for medical imaging",
           "Explainable deep learning in PyTorch",
           "Healthcare apps with Flutter and FastAPI",
           "Competitive programming in C++"]


def hero(t):
    t = THEMES["dark"]
    W, H = 860, 270
    layers = [(560, 3), (642, 5), (724, 4), (806, 2)]
    pts = [[(x, H / 2 + (i - (n - 1) / 2) * 44) for i in range(n)] for x, n in layers]
    edges, sparks, k = [], [], 0
    for a, b in zip(pts, pts[1:]):
        for p in a:
            for q in b:
                edges.append(f'<path d="M{p[0]} {p[1]}L{q[0]} {q[1]}"/>')
    # signals that travel through the whole network, one route each
    for r, (route, col) in enumerate([((0, 1, 1, 0), "gold"), ((1, 3, 2, 1), "steel"), ((2, 2, 0, 0), "gold"),
                                      ((1, 0, 3, 1), "steel"), ((0, 4, 2, 0), "gold")]):
        d = "M" + "L".join(f"{pts[l][i][0]} {pts[l][i][1]}" for l, i in enumerate(route))
        sparks.append(f'<circle r="3.5" fill="{t[col]}" opacity="0"><animateMotion dur="3.6s" begin="{r*.72:.2f}s" '
                      f'repeatCount="indefinite" path="{d}"/><animate attributeName="opacity" dur="3.6s" '
                      f'begin="{r*.72:.2f}s" repeatCount="indefinite" values="0;1;1;0" keyTimes="0;.08;.9;1"/></circle>')
    nodes = "".join(f'<circle cx="{x}" cy="{y}" r="8" fill="{t["bg"]}" stroke="{t["gold"] if l % 2 == 0 else t["steel"]}" '
                    f'stroke-width="2" style="animation:pulse 3.6s ease-in-out {l*.9:.1f}s infinite"/>'
                    for l, layer in enumerate(pts) for x, y in layer)

    # typewriter: each phrase is revealed by a clip rectangle that grows and shrinks
    cw, step = 10.2, 1 / len(PHRASES)
    defs, lines = [], []
    f = lambda v: f"{v:.4f}".rstrip("0").rstrip(".") or "0"
    curX, curT = [], []
    for i, s in enumerate(PHRASES):
        full, a = len(s) * cw, i * step
        times = [0, a, a + step * .36, a + step * .82, a + step * .97, 1]
        vals = [0, 0, full, full, 0, 0]
        if i == 0:
            times, vals = times[1:], vals[1:]
        curT += [a, a + step * .36, a + step * .82, a + step * .97]
        curX += [0, full, full, 0]
        kt, kv = ";".join(map(f, times)), ";".join(map(f, vals))
        base = f(full) if i == 0 else "0"
        defs.append(f'<clipPath id="c{i}"><rect x="44" y="150" height="30" width="{base}"><animate attributeName="width" '
                    f'dur="18s" repeatCount="indefinite" keyTimes="{kt}" values="{kv}"/></rect></clipPath>')
        lines.append(f'<g clip-path="url(#c{i})">' + text(44, 173, s, 17, t["gold"], 500, MONO,
                     f'textLength="{f(full)}" lengthAdjust="spacing"') + "</g>")
    curT.append(1); curX.append(0)
    cursor = (f'<g><animateTransform attributeName="transform" type="translate" dur="18s" repeatCount="indefinite" '
              f'keyTimes="{";".join(map(f, curT))}" values="{";".join(f(v)+" 0" for v in curX)}"/>'
              f'<rect x="47" y="158" width="9" height="20" fill="{t["steel"]}" style="animation:blink 1s infinite"/></g>')

    body = (f'<defs>{"".join(defs)}<linearGradient id="bg" x2="1" y2="1"><stop stop-color="#0A1224"/>'
            f'<stop offset="1" stop-color="#172C55"/></linearGradient>'
            f'<linearGradient id="n" gradientUnits="userSpaceOnUse" x1="0" x2="240" y1="0" y2="60">'
            f'<stop stop-color="{t["text"]}"/><stop offset=".5" stop-color="{t["gold"]}"/><stop offset="1" stop-color="{t["text"]}"/>'
            f'<animateTransform attributeName="gradientTransform" type="translate" values="-260 0;620 0;620 0" '
            f'keyTimes="0;.45;1" dur="7s" repeatCount="indefinite"/></linearGradient><linearGradient id="g"><stop stop-color="{t["gold"]}"/>'
            f'<stop offset="1" stop-color="{t["steel"]}"/></linearGradient></defs>'
            f'<rect x=".5" y=".5" width="{W-1}" height="{H-1}" rx="14" fill="url(#bg)" stroke="{t["line"]}"/>'
            f'<g fill="none" stroke="#3A5080" stroke-width="1" opacity=".7">{"".join(edges)}</g>{"".join(sparks)}{nodes}'
            f'<g class="in">{text(42, 94, "Mohammad Zunayed", 50, "url(#n)", 700, extra='textLength="476" lengthAdjust="spacingAndGlyphs"')}</g>'
            f'<g class="in" style="animation-delay:.2s">{text(44, 130, "CSE undergraduate in Data Science and AI", 21, t["mute"])}</g>'
            f'{"".join(lines)}{cursor}'
            f'<rect x="44" y="204" width="440" height="3" rx="1.5" fill="{t["line"]}"/>'
            f'<path d="M44 205.5H484" stroke="url(#g)" stroke-width="3" stroke-linecap="round" stroke-dasharray="120 880" '
            f'style="animation:flow 7s linear infinite"/>'
            f'<g class="in" style="animation-delay:.4s">{text(44, 240, "BUBT, Dhaka, Bangladesh", 16, t["mute"])}</g>')
    return svg(W, H, "Mohammad Zunayed, CSE undergraduate in Data Science and AI at BUBT, Dhaka", body)


# ---------------------------------------------------------------- project cards
def icon(kind, t):
    b, g, m = t["gold"], t["steel"], t["line"]
    s = 'fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"'
    if kind == "pulse":
        d = "M2 24H13L18 11L26 37L31 24H46"
        return (f'<path d="{d}" {s} stroke="{m}"/><path d="{d}" {s} stroke="{g}" pathLength="100" stroke-dasharray="32 68">'
                f'<animate attributeName="stroke-dashoffset" from="100" to="0" dur="2.4s" repeatCount="indefinite"/></path>')
    if kind == "eye":
        return (f'<path d="M3 24Q24 4 45 24Q24 44 3 24Z" {s} stroke="{b}"/><circle cx="24" cy="24" r="7" {s} stroke="{g}"/>'
                f'<path d="M24 7V41" stroke="{g}" stroke-width="2" opacity=".8"><animateTransform attributeName="transform" '
                f'type="translate" values="-17 0;17 0;-17 0" dur="4s" repeatCount="indefinite"/></path>')
    if kind == "fed":
        out = ""
        for i, (x, y) in enumerate([(24, 6), (41, 34), (7, 34)]):
            out += (f'<path d="M{x} {y}L24 25" stroke="{m}" stroke-width="2"/><circle cx="{x}" cy="{y}" r="4.5" fill="{b}"/>'
                    f'<circle r="2.6" fill="{g}"><animateMotion dur="2.4s" begin="-{i*.8:.1f}s" repeatCount="indefinite" '
                    f'path="M{x} {y}L24 25L{x} {y}"/></circle>')
        return out + f'<circle cx="24" cy="25" r="7" fill="{g}"/>'
    if kind == "code":
        return (f'<path d="M14 13L4 24L14 35M34 13L44 24L34 35" {s} stroke="{b}"/>'
                f'<path d="M24 14V34" {s} stroke="{g}" style="animation:blink 1.1s infinite"/>')
    if kind == "ring":
        return (f'<circle cx="24" cy="24" r="18" {s} stroke="{m}"/><circle cx="24" cy="24" r="18" {s} stroke="{b}" '
                f'pathLength="100" stroke-dasharray="72 100" transform="rotate(-90 24 24)"><animate attributeName="stroke-dasharray" '
                f'values="0 100;72 100;72 100;0 100" keyTimes="0;.35;.85;1" dur="6s" repeatCount="indefinite"/></circle>'
                f'<path d="M16 24L22 30L33 18" {s} stroke="{g}"/>')
    # cube
    return (f'<path d="M24 4L42 14V34L24 44L6 34V14Z" {s} stroke="{b}"/><path d="M6 14L24 24L42 14M24 24V44" {s} stroke="{g}" '
            f'style="animation:pulse 3s ease-in-out infinite"/>')


PROJECTS = [
    ("healthbridge", "HealthBridge BD", "pulse",
     ["Bengali healthcare information app with", "medicine search, pharmacy discovery and triage", "guidance. Capstone prototype."],
     ["Flutter", "FastAPI", "PostgreSQL", "Next.js"]),
    ("retinopathy", "Diabetic Retinopathy Grading", "eye",
     ["Gated fusion of CNNs and a Swin transformer,", "with visual explanations, on APTOS 2019.", "Swin-Tiny out-of-fold QWK: 0.9104."],
     ["PyTorch", "Swin-Tiny", "Grad-CAM++"]),
    ("fedmedx", "FEDMED-X", "fed",
     ["Federated learning for medical image", "classification, configured for non-IID clients and", "differential privacy."],
     ["Python", "PyTorch", "FedProx", "Opacus"]),
    ("lexicode", "LexiCode", "code",
     ["Mobile assistant that pairs IELTS and English", "practice with an AI tutor that reviews your code."],
     ["Flutter", "Firebase", "TypeScript", "LLM API"]),
    ("lifeos", "LifeOS Pro", "ring",
     ["Study dashboard for students: routine planner,", "task board, focus timer and progress analytics."],
     ["Next.js", "TypeScript", "Tailwind", "Zustand"]),
    ("portfolio", "3D Portfolio", "cube",
     ["My personal site with interactive 3D scenes,", "live at zunayed7.netlify.app."],
     ["React", "Three.js", "Framer Motion"]),
]
CW = 412


def card(p, t, i):
    _, name, kind, desc, tech = p
    H = 192
    body = (f'<rect x=".5" y=".5" width="{CW-1}" height="{H-1}" rx="12" fill="{t["panel"]}" stroke="{t["line"]}"/>'
            f'<rect x="1" y="1" width="{CW-2}" height="{H-2}" rx="11.5" fill="none" stroke="{t["gold"]}" stroke-width="2" '
            f'pathLength="1000" stroke-dasharray="110 890" stroke-linecap="round" '
            f'style="animation:flow 9s linear {-i*1.5}s infinite"/>'
            f'<g transform="translate({CW-68} 20)">{icon(kind, t)}</g>'
            + text(22, 42, name, 19, t["text"], 650)
            + "".join(text(22, 72 + j * 20, d, 14, t["mute"]) for j, d in enumerate(desc))
            + chips(tech, 22, 146, CW - 16, t)[0])
    return svg(CW, H, f"{name}: {' '.join(desc)} Built with {', '.join(tech)}.", body)


# ---------------------------------------------------------------- live demos
DH = 318


def num(v):
    return f"{v:.4f}".rstrip("0").rstrip(".") or "0"


def anim(attr, dur, frames, mode="linear"):
    """frames: [(second, value), ...] from 0 to dur, looping."""
    return (f'<animate attributeName="{attr}" dur="{dur}s" repeatCount="indefinite" calcMode="{mode}" '
            f'keyTimes="{";".join(num(a / dur) for a, _ in frames)}" values="{";".join(str(v) for _, v in frames)}"/>')


def show(dur, a, b):
    """Visible only between seconds a and b."""
    fr = ([(0, 0)] if a > 0 else []) + [(a, 1)] + ([(b, 0)] if b < dur else [])
    return anim("opacity", dur, fr, "discrete")


def demo(t, title, sub, alt, body):
    return svg(CW, DH, alt, f'<rect x=".5" y=".5" width="{CW-1}" height="{DH-1}" rx="12" fill="{t["panel"]}" stroke="{t["line"]}"/>'
               + text(22, 35, title, 16.5, t["text"], 650)
               + text(CW - 22, 35, sub, 12.5, t["mute"], extra='text-anchor="end"')
               + f'<path d="M1 50H{CW-1}" stroke="{t["line"]}"/>' + body)


# (train loss, validation QWK) per epoch: Swin-Tiny, fold 3 of 0-4 (the median fold), from stage5_swin_tiny.ipynb
RUN = [(1.3191, 0.7756), (0.9495, 0.8555), (0.8749, 0.8608), (0.7289, 0.8941), (0.6509, 0.891), (0.603, 0.9018), (0.5323, 0.8975), (0.4518, 0.9056), (0.3933, 0.9113), (0.3796, 0.913)]


def training(t):
    D, x0, x1 = 14, 60, CW - 26
    X = lambda i: x0 + i * (x1 - x0) / 9
    def panel(vals, lo, hi, top, h, col, label, fmt):
        Y = lambda v: top + h - (v - lo) / (hi - lo) * h
        out = text(22, top - 10, label, 12.5, t["text"], 600)
        for v in (lo, hi):
            out += (f'<path d="M{x0} {Y(v):.1f}H{x1}" stroke="{t["line"]}"/>'
                    + text(x0 - 8, Y(v) + 4, fmt % v, 11.5, t["mute"], extra='text-anchor="end"'))
        pts = " ".join(f"{X(i):.1f},{Y(v):.1f}" for i, v in enumerate(vals))
        out += f'<polyline points="{pts}" fill="none" stroke="{col}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" clip-path="url(#r)"/>'
        xs = [(0, X(0))] + [(1 + i, f"{X(i):.1f}") for i in range(10)] + [(D, f"{X(9):.1f}")]
        ys = [(0, f"{Y(vals[0]):.1f}")] + [(1 + i, f"{Y(v):.1f}") for i, v in enumerate(vals)] + [(D, f"{Y(vals[-1]):.1f}")]
        return out + (f'<circle r="5" cx="{X(9):.1f}" cy="{Y(vals[-1]):.1f}" fill="{col}" stroke="{t["panel"]}" stroke-width="2">'
                      f'{anim("cx", D, xs)}{anim("cy", D, ys)}</circle>')
    loss, qwk = [a for a, _ in RUN], [b for _, b in RUN]
    grow = [(0, 4), (1, 4), (10, x1 - x0 + 12), (D, x1 - x0 + 12)]
    body = f'<clipPath id="r"><rect x="{x0-4}" y="50" width="{x1-x0+12}" height="210">{anim("width", D, grow)}</rect></clipPath>'
    body += panel(loss, .2, 1.4, 88, 62, t["steel"], "Training loss", "%.1f")
    body += panel(qwk, .76, .92, 188, 62, t["gold"], "Validation QWK", "%.2f")
    body += f'<rect x="14" y="268" width="{CW-28}" height="36" rx="7" fill="{t["chip"]}"/>'
    for i, (a, b) in enumerate(RUN):
        start, end = (0 if i == 0 else i + 1), (D if i == 9 else i + 2)
        body += (f'<g opacity="{1 if i == 9 else 0}">{show(D, start, end)}'
                 + text(26, 291, f"epoch {i+1:02d}/10   loss {a:.4f}   qwk {b:.4f}", 13.5, t["text"], 500, MONO, 'xml:space="preserve"') + "</g>")
    return demo(t, "Training run", "Swin-Tiny on APTOS 2019",
                f"Replay of a real training run: over 10 epochs loss falls from {loss[0]} to {loss[-1]} and validation QWK rises from {qwk[0]} to {max(qwk)}", body)


GRID = ["S..#......#....", ".#.#.####.#.##.", ".#...#....#..#.", ".###.#.##.##.#.", "...#...#.....#.", ".#...#...###..T"]


def bfs(t):
    from collections import deque
    D, R, C, pitch, x0, y0 = 11, len(GRID), len(GRID[0]), 24.6, 22, 62
    find = lambda ch: next((r, c) for r in range(R) for c in range(C) if GRID[r][c] == ch)
    s, goal = find("S"), find("T")
    dist, prev, q = {s: 0}, {}, deque([s])
    while q:
        r, c = q.popleft()
        for n in ((r + 1, c), (r, c + 1), (r - 1, c), (r, c - 1)):
            if 0 <= n[0] < R and 0 <= n[1] < C and GRID[n[0]][n[1]] != "#" and n not in dist:
                dist[n] = dist[r, c] + 1; prev[n] = (r, c); q.append(n)
    path = [goal]
    while path[-1] != s:
        path.append(prev[path[-1]])
    path.reverse()
    far = dist[goal]
    out = ""
    for r in range(R):
        for c in range(C):
            x, y = x0 + c * pitch, y0 + r * 23
            box = f'x="{x:.1f}" y="{y}" width="21.6" height="20" rx="4"'
            if GRID[r][c] == "#":
                out += f'<rect {box} fill="{t["bg"]}" stroke="{t["line"]}"/>'
                continue
            out += f'<rect {box} fill="{t["chip"]}"/>'
            if (r, c) in dist and dist[r, c] <= far:
                a = .4 + dist[r, c] / far * 6
                out += f'<rect {box} fill="{t["steel"]}" opacity=".5">{anim("opacity", D, [(0, 0), (a, 0), (a + .25, 1), (a + 1.1, .5), (D - .6, .5), (D, 0)])}</rect>'
            if (r, c) in path:
                a = 6.8 + path.index((r, c)) / len(path) * 1.6
                out += f'<rect {box} fill="{t["gold"]}">{anim("opacity", D, [(0, 0), (a, 0), (a + .15, 1), (D - .6, 1), (D, 0)])}</rect>'
    for r, c in (s, goal):
        out += (f'<circle cx="{x0 + c*pitch + 10.8:.1f}" cy="{y0 + r*23 + 10}" r="6.5" fill="{t["panel"]}" stroke="{t["gold"]}" stroke-width="3"/>')
    code = [[("k", "auto"), ("", " [r, c] = q.front(); q.pop();")],
            [("k", "for"), ("", " ("), ("k", "auto"), ("", " [x, y] : neighbors(r, c))")],
            [("", "  "), ("k", "if"), ("", " (dist[x][y] == "), ("n", "-1"), ("", ") {")],
            [("", "    dist[x][y] = dist[r][c] + "), ("n", "1"), ("", ";")],
            [("", "    q.push({x, y});  }")]]
    top = 226
    spots = [0, 1, 2, 3, 4] * 4
    move = [(.4 + i * .3, top - 13 + 18 * k) for i, k in enumerate(spots)]
    out += (f'<rect x="14" y="{top-13}" width="{CW-28}" height="18" rx="4" fill="{t["gold"]}" opacity="0">'
            f'{anim("y", D, [(0, top - 13)] + move, "discrete")}{anim("opacity", D, [(0, 0), (.4, .2), (6.5, 0)], "discrete")}</rect>')
    for i, line in enumerate(code):
        spans = "".join(f'<tspan fill="{dict(k=t["gold"], n=t["steel"]).get(k, t["text"])}">{escape(v)}</tspan>' for k, v in line)
        out += f'<text x="22" y="{top + i*18}" font-family="{MONO}" font-size="13" xml:space="preserve">{spans}</text>'
    return demo(t, "Shortest path with BFS", f"{far} steps", "Breadth-first search explores a maze and traces the shortest path, next to its C++ code", out)


def architecture(t):
    D = 6
    box = {"app": (20, 76, "Flutter app", "patients"), "admin": (20, 176, "Next.js", "admin"),
           "api": (152, 126, "FastAPI", "backend"), "pg": (284, 76, "PostgreSQL", "PostGIS"), "redis": (284, 176, "Redis", "in-memory store")}
    w, h = 108, 56
    wire = {"app": f"M128 104H140V146H152", "admin": f"M128 204H140V162H152", "pg": f"M260 146H272V104H284", "redis": f"M260 162H272V204H284"}
    out = "".join(f'<path d="{d}" fill="none" stroke="{t["line"]}" stroke-width="2"/>' for d in wire.values())
    def packet(k, a, b, col, back=False):
        pts = "1;1;0;0" if back else "0;0;1;1"
        return (f'<circle r="5" fill="{col}" opacity="0"><animateMotion dur="{D}s" repeatCount="indefinite" path="{wire[k]}" '
                f'calcMode="linear" keyPoints="{pts}" keyTimes="0;{num(a/D)};{num(b/D)};1"/>{show(D, a, b)}</circle>')
    g, s = t["gold"], t["steel"]
    out += packet("app", .3, .9, g) + packet("redis", 1.2, 1.7, g) + packet("redis", 1.8, 2.3, s, True) + packet("app", 2.6, 3.2, s, True)
    out += packet("admin", 3.3, 3.9, g) + packet("pg", 4.1, 4.6, g) + packet("pg", 4.7, 5.2, s, True) + packet("admin", 5.3, 5.9, s, True)
    lit = {"app": [(.0, .3), (3.2, 3.6)], "api": [(.9, 1.2), (2.3, 2.6), (3.9, 4.1), (5.2, 5.4)], "redis": [(1.7, 1.9)], "pg": [(4.6, 4.8)], "admin": [(2.9, 3.3), (5.9, 5.99)]}
    for k, (x, y, a, b) in box.items():
        out += (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="9" fill="{t["chip"]}" stroke="{t["line"]}"/>'
                + "".join(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="9" fill="none" stroke="{g}" stroke-width="2" opacity="0">{show(D, m, n)}</rect>' for m, n in lit[k])
                + text(x + w / 2, y + 25, a, 14, t["text"], 600, extra='text-anchor="middle"')
                + text(x + w / 2, y + 43, b, 12, t["mute"], extra='text-anchor="middle"'))
    out += (f'<circle cx="28" cy="272" r="5" fill="{g}"/>' + text(40, 276.5, "Request", 13, t["mute"])
            + f'<circle cx="112" cy="272" r="5" fill="{s}"/>' + text(124, 276.5, "Response", 13, t["mute"])
            + text(22, 300, "Docker Compose runs the database and Redis.", 13, t["mute"]))
    return demo(t, "System architecture", "HealthBridge BD",
                "HealthBridge BD architecture: a Flutter app and a Next.js admin call a FastAPI backend, which uses PostgreSQL with PostGIS and Redis", out)


def federated(t):
    D, n = 10, 5
    g, s = t["gold"], t["steel"]
    cx = [50 + i * 78 for i in range(n)]
    sx, sy, cy = CW / 2, 92, 196
    out = "".join(f'<path d="M{x} {cy-20}L{sx} {sy+22}" stroke="{t["line"]}" stroke-width="2"/>' for x in cx)
    for i, x in enumerate(cx):
        for a, b, col, back in ((2.6 + i * .12, 4.3 + i * .12, g, False), (7.4, 9.0, s, True)):
            pts = "1;1;0;0" if back else "0;0;1;1"
            out += (f'<circle r="5" fill="{col}" opacity="0"><animateMotion dur="{D}s" repeatCount="indefinite" path="M{x} {cy-20}L{sx} {sy+22}" '
                    f'calcMode="linear" keyPoints="{pts}" keyTimes="0;{num(a/D)};{num(b/D)};1"/>{show(D, a, b)}</circle>')
    out += (f'<rect x="{sx-62}" y="{sy-24}" width="124" height="46" rx="9" fill="{t["chip"]}" stroke="{t["line"]}"/>'
            f'<rect x="{sx-62}" y="{sy-24}" width="124" height="46" rx="9" fill="none" stroke="{g}" stroke-width="2.5" opacity="0">{show(D, 5, 7.4)}</rect>'
            + text(sx, sy + 4, "Global model", 14, t["text"], 600, extra='text-anchor="middle"'))
    for i, x in enumerate(cx):
        out += f'<rect x="{x-29}" y="{cy-20}" width="58" height="46" rx="8" fill="{t["chip"]}" stroke="{t["line"]}"/>'
        out += f'<path d="M{x-5} {cy-11}h10v8h8v10h-8v8h-10v-8h-8v-10h8z" fill="{s}"/>'
        # local training progress under each hospital
        out += (f'<rect x="{x-29}" y="{cy+32}" width="58" height="4" rx="2" fill="{t["line"]}"/><rect x="{x-29}" y="{cy+32}" width="58" height="4" rx="2" fill="{g}">'
                f'{anim("width", D, [(0, 0), (1.7 + i * .15, 58), (D - .1, 58), (D, 0)])}</rect>')
    steps = ["1. Each hospital trains on its own images", "2. Only model updates leave the hospital", "3. The server combines the updates", "4. Every hospital gets the new model"]
    out += f'<rect x="14" y="268" width="{CW-28}" height="36" rx="7" fill="{t["chip"]}"/>'
    for i, st in enumerate(steps):
        out += f'<g opacity="{1 if i == 1 else 0}">{show(D, i * 2.5, (i + 1) * 2.5)}' + text(26, 291, st, 14, t["text"], 500) + "</g>"
    out += text(22, 254, "5 simulated hospitals, 50 rounds, FedProx", 12.5, t["mute"])
    return demo(t, "Federated learning round", "FEDMED-X", "Federated learning: five simulated hospitals train locally and share only model updates with a server, which returns a better model", out)


DEMOS = [("training", training), ("bfs", bfs), ("architecture", architecture), ("federated", federated)]


# ---------------------------------------------------------------- tech stack
STACK = [
    ("ai", "Machine learning and data", ["Python", "PyTorch", "TensorFlow", "Keras", "scikit-learn", "Pandas", "NumPy",
                                          "OpenCV", "Matplotlib", "Seaborn", "Jupyter"]),
    ("apps", "Web and mobile", ["React", "Next.js", "Flutter", "Three.js", "Tailwind CSS", "Bootstrap", "Vite",
                                 "TypeScript", "JavaScript", "HTML", "CSS"]),
    ("backend", "Backend and databases", ["FastAPI", "Node.js", "Express", "PostgreSQL", "MySQL", "MongoDB", "Firebase"]),
    ("tools", "Languages and tools", ["C++", "C", "Java", "Dart", "SQL", "Git", "Docker", "Linux", "AWS", "Figma", "Postman"]),
]


def stack(s, t, i):
    _, name, items = s
    H = 164
    inner, _ = chips(items, 22, 58, CW - 16, t, 13)
    body = (f'<rect x=".5" y=".5" width="{CW-1}" height="{H-1}" rx="12" fill="{t["panel"]}" stroke="{t["line"]}"/>'
            f'<circle cx="28" cy="33" r="5" fill="{t["gold"] if i % 3 == 0 else t["steel"]}" style="animation:pulse 2.6s ease-in-out {i*.4}s infinite"/>'
            + text(44, 39, name, 16.5, t["text"], 650) + f'<g class="in" style="animation-delay:{.15*i:.2f}s">{inner}</g>')
    return svg(CW, H, f"{name}: {', '.join(items)}", body)


def button(label, t, primary=False):
    w = round(width(label, 14)) + 40
    fill, fg, st = (t["fill"], t["on"], t["fill"]) if primary else (t["panel"], t["text"], t["line"])
    return svg(w, 36, label, f'<rect x=".5" y=".5" width="{w-1}" height="35" rx="8" fill="{fill}" stroke="{st}"/>'
               + text(w / 2, 23, label, 14, fg, 600, extra='text-anchor="middle"'))


# ---------------------------------------------------------------- contribution graph
def calendar():
    if "--calendar" in sys.argv:
        data = json.loads(Path(sys.argv[sys.argv.index("--calendar") + 1]).read_text(encoding="utf8"))
    else:
        q = ('{user(login:"%s"){contributionsCollection{contributionCalendar{totalContributions '
             'weeks{contributionDays{date contributionCount weekday}}}}}}' % USER)
        req = urllib.request.Request("https://api.github.com/graphql", json.dumps({"query": q}).encode(),
                                     {"Authorization": "bearer " + os.environ["GITHUB_TOKEN"], "User-Agent": "profile-readme"})
        data = json.load(urllib.request.urlopen(req, timeout=30))
    return data["data"]["user"]["contributionsCollection"]["contributionCalendar"]


def activity(cal, t):
    W, H, pitch, x0, y0 = 860, 226, 15, 33, 84
    weeks = cal["weeks"]
    days = [d for w in weeks for d in w["contributionDays"]]
    counts = sorted(d["contributionCount"] for d in days if d["contributionCount"])
    q = [counts[int(len(counts) * f)] for f in (.25, .5, .75)] if counts else [1, 2, 3]
    level = lambda n: 0 if not n else 1 + sum(n > v for v in q)
    cols, months, last = [], [], None
    for i, w in enumerate(weeks):
        first = date.fromisoformat(w["contributionDays"][0]["date"])
        if first.month != last:
            if last is not None or first.day < 15:
                months.append(text(x0 + i * pitch, y0 - 9, first.strftime("%b"), 12, t["mute"]))
            last = first.month
        cells = "".join(f'<rect x="{x0+i*pitch}" y="{y0+d["weekday"]*pitch}" width="12" height="12" rx="2.5" '
                        f'fill="{t["heat"][level(d["contributionCount"])]}"/>' for d in w["contributionDays"])
        cols.append(f'<g class="w" style="animation-delay:{i*.07:.2f}s">{cells}</g>')
    active = sum(d["contributionCount"] > 0 for d in days)
    body = (f'<rect x=".5" y=".5" width="{W-1}" height="{H-1}" rx="12" fill="{t["panel"]}" stroke="{t["line"]}"/>'
            + text(x0, 38, f'{cal["totalContributions"]} contributions in the last year', 17, t["text"], 650)
            + text(W - x0, 38, f"{active} active days", 14, t["mute"], extra='text-anchor="end"')
            + "".join(months) + "".join(cols)
            + text(x0, H - 14, "Less", 12, t["mute"])
            + "".join(f'<rect x="{x0+34+k*16}" y="{H-24}" width="12" height="12" rx="2.5" fill="{c}"/>' for k, c in enumerate(t["heat"]))
            + text(x0 + 120, H - 14, "More", 12, t["mute"]))
    css = "@keyframes wave{0%,16%,100%{opacity:1}7%{opacity:.3}}.w{animation:wave 7s ease-in-out infinite}"
    return svg(W, H, f'{cal["totalContributions"]} contributions in the last year on {active} active days', body, css)


def save(name, fn):
    for mode, t in THEMES.items():
        (OUT / f"{name}-{mode}.svg").write_text(fn(t), encoding="utf8", newline="\n")


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    cal = calendar()
    save("activity", lambda t: activity(cal, t))
    if "--activity" not in sys.argv:
        save("header", hero)
        for i, p in enumerate(PROJECTS):
            save("project-" + p[0], lambda t: card(p, t, i))
        for name, fn in DEMOS:
            save("demo-" + name, fn)
        for i, s in enumerate(STACK):
            save("stack-" + s[0], lambda t: stack(s, t, i))
        for n in ("Portfolio", "LinkedIn", "Kaggle", "Email", "Behance"):
            save("link-" + n.lower(), lambda t: button(n, t, n == "Portfolio"))
