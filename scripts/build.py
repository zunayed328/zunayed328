"""Draws every image used in the profile README.

  python scripts/build.py             redraw everything (needs numpy)
  python scripts/build.py --activity  redraw only the contribution city (used by the workflow,
                                      standard library only)

blackhole.py prepares the picture in the header and only has to run again when it is changed.
The films (Bug and Patch, the marble machine and the little dragons) are made in the folder film.

Needs GITHUB_TOKEN (or a saved calendar passed with --calendar FILE) for the contributions.
GitHub shows README images without JavaScript, so everything here is plain SVG animation.
The names that end in -small are the versions for phones.
"""
import base64, json, math, os, random, sys, urllib.request
from datetime import date
from html import escape
from pathlib import Path

USER = "zunayed328"
HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "assets"
SANS = "'Segoe UI',-apple-system,BlinkMacSystemFont,'Noto Sans',Helvetica,Arial,sans-serif"
MONO = "ui-monospace,SFMono-Regular,Consolas,'Liberation Mono',Menlo,monospace"

# Night navy and gold, the colours of the black hole in the header.
T = dict(bg="#070C1A", panel="#0F1A34", line="#2B3D63", text="#F5F2EA", mute="#B3BFD6",
         gold="#EBC263", steel="#86B0E8", chip="#1C2B4D", on="#0A1224",
         heat=["#182440", "#3E5788", "#8A8C93", "#CDB667", "#FFDD7A"])

BASE_CSS = """
@keyframes in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes flow{to{stroke-dashoffset:-1000}}
@keyframes pulse{0%,100%{opacity:.35}50%{opacity:1}}
@keyframes blink{0%,49%{opacity:1}50%,100%{opacity:0}}
@keyframes bob{0%,100%{transform:translateY(-4px)}50%{transform:translateY(5px)}}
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
        out.append(f'<rect x="{cx}" y="{y}" width="{w}" height="{h}" rx="8" fill="#FFFFFF" fill-opacity=".09" stroke="#FFFFFF" stroke-opacity=".14"/>'
                   + text(cx + w / 2, y + 17, s, size, t["text"], 500, extra='text-anchor="middle"'))
        cx += w + gap
    return "".join(out), y + h


# ---------------------------------------------------------------- glass
CW, TOP, FOOT = 412, 20, 14     # card width, and the space above and below a card where its spheres float
BALLS = {"gold": ("#FFF1C4", "#E9BC58", "#7A4712"), "steel": ("#E2EFFF", "#6C9FE6", "#17315F")}


def glass(w, h, title, body, balls=(("gold", 352, 28, 24), ("steel", 28, None, 11)), hover=None, css=""):
    """A floating glass panel. Spheres drift behind it: sharp outside the panel, blurred through it.

    hover=(slot, slots) makes a light and water rings cross the card in turn with its neighbours.
    """
    x0, y0, pw, ph = 4, TOP, w - 8, h - TOP - FOOT
    defs = [f'<clipPath id="p"><rect x="{x0}" y="{y0}" width="{pw}" height="{ph}" rx="18"/></clipPath>'
            f'<linearGradient id="pane" x2=".6" y2="1"><stop stop-color="#1A2A54"/><stop offset=".55" stop-color="#0D1733"/><stop offset="1" stop-color="#0A1129"/></linearGradient>'
            f'<linearGradient id="edge" x2="1" y2="1"><stop stop-color="#FFFFFF" stop-opacity=".75"/><stop offset=".35" stop-color="#FFFFFF" stop-opacity=".12"/>'
            f'<stop offset=".7" stop-color="#FFFFFF" stop-opacity=".08"/><stop offset="1" stop-color="#EBC263" stop-opacity=".65"/></linearGradient>'
            f'<linearGradient id="sheen" y2="1" x2="0"><stop stop-color="#FFFFFF" stop-opacity=".13"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>']
    sharp, soft = "", ""
    for i, (kind, bx, by, r) in enumerate(balls):
        a, b, c = BALLS[kind]
        by = h - r - 6 if by is None else by
        defs.append(f'<radialGradient id="b{i}" cx=".36" cy=".3" r=".75"><stop stop-color="{a}"/><stop offset=".45" stop-color="{b}"/><stop offset="1" stop-color="{c}"/></radialGradient>'
                    f'<radialGradient id="s{i}"><stop stop-color="{b}" stop-opacity=".62"/><stop offset=".45" stop-color="{b}" stop-opacity=".34"/><stop offset="1" stop-color="{b}" stop-opacity="0"/></radialGradient>')
        move = f'style="animation:bob {5+i*1.7}s ease-in-out {-i*1.3}s infinite"'
        sharp += f'<circle cx="{bx}" cy="{by}" r="{r}" fill="url(#b{i})" {move}/>'
        soft += f'<circle cx="{bx}" cy="{by}" r="{r*2.1:.0f}" fill="url(#s{i})" {move}/>'
    lamp, rim, rings = "", "", ""
    if hover:
        slot, slots = hover
        D, a = slots * 2.4, slot * 2.4
        b, hit = a + 2.9, a + 1.25
        k = lambda *v: ";".join(num(min(max(x, 0), D) / D) for x in v)
        defs.append('<radialGradient id="lamp"><stop stop-color="#FFF4D2" stop-opacity=".42"/><stop offset=".5" stop-color="#EBC263" stop-opacity=".13"/><stop offset="1" stop-color="#EBC263" stop-opacity="0"/></radialGradient>')
        hx, hy = w * .56, TOP + ph * .55
        # the last card wraps round to the start of the loop, so clamp its times inside the loop
        b = min(b, D - .01)
        lamp = (f'<g opacity="0"><animate attributeName="opacity" dur="{D}s" repeatCount="indefinite" keyTimes="0;{k(a)};{k(a+.35)};{k(b-.5)};{k(b)};1" values="0;0;1;1;0;0"/>'
                f'<circle r="150" fill="url(#lamp)"><animateMotion dur="{D}s" repeatCount="indefinite" calcMode="linear" keyTimes="0;{k(a)};{k(b)};1" keyPoints="0;0;1;1" '
                f'path="M-30 {TOP+ph*.25:.0f}Q{hx:.0f} {hy+ph*.35:.0f} {w+30} {TOP+ph*.3:.0f}"/></circle></g>')
        rim = (f'<rect x="{x0}" y="{y0}" width="{pw}" height="{ph}" rx="18" fill="none" stroke="#FFE7A8" stroke-width="2" opacity="0">'
               f'<animate attributeName="opacity" dur="{D}s" repeatCount="indefinite" keyTimes="0;{k(a)};{k(a+.5)};{k(b-.6)};{k(b)};1" values="0;0;.9;.9;0;0"/></rect>')
        for n in range(4):
            s, e = hit + n * .16, min(hit + n * .16 + 1.5, D - .01)
            for stroke, off in (("#FFFFFF", 0), ("#050A18", 2.2)):
                rings += (f'<ellipse cx="{hx:.0f}" cy="{hy+off:.0f}" rx="0" ry="0" fill="none" stroke="{stroke}" stroke-width="{2.2-n*.4:.1f}" opacity="0">'
                          + "".join(f'<animate attributeName="{at}" dur="{D}s" repeatCount="indefinite" keyTimes="0;{k(s)};{k(e)};1" values="0;0;{m};{m}"/>' for at, m in (("rx", 190 - n * 28), ("ry", 112 - n * 17)))
                          + f'<animate attributeName="opacity" dur="{D}s" repeatCount="indefinite" keyTimes="0;{k(s)};{k(s+.02)};{k(e)};1" values="0;0;{.62-n*.1:.2f};0;0"/></ellipse>')
    inner = (f'<defs>{"".join(defs)}</defs>{sharp}'
             f'<rect x="{x0}" y="{y0}" width="{pw}" height="{ph}" rx="18" fill="url(#pane)" fill-opacity=".97"/>'
             f'<g clip-path="url(#p)">{soft}<rect x="{x0}" y="{y0}" width="{pw}" height="{ph*.42:.0f}" fill="url(#sheen)"/>{lamp}</g>'
             f'<rect x="{x0+.75}" y="{y0+.75}" width="{pw-1.5}" height="{ph-1.5}" rx="17.3" fill="none" stroke="url(#edge)" stroke-width="1.5"/>{rim}'
             f'<g clip-path="url(#p)">{rings}</g>{body}')
    return svg(w, h, title, inner, css)


# ---------------------------------------------------------------- header
ENDINGS = ["at the smallest details", "at what is inside a medicine", "at pictures that never leave the hospital", "at code, line by line"]


def typed(phrases, x, y, size, cw, dur, color, cursor):
    """Typewriter: each phrase is revealed by a clip rectangle that grows and shrinks."""
    step, defs, lines, cx, ct = 1 / len(phrases), "", "", [], []
    for i, s in enumerate(phrases):
        full, a = len(s) * cw, i * step
        times, vals = [0, a, a + step * .36, a + step * .82, a + step * .97, 1], [0, 0, full, full, 0, 0]
        if i == 0:
            times, vals = times[1:], vals[1:]
        ct += [a, a + step * .36, a + step * .82, a + step * .97]
        cx += [0, full, full, 0]
        defs += (f'<clipPath id="c{i}"><rect x="{x}" y="{y-size*1.2:.0f}" height="{size*1.7:.0f}" width="{num(full) if i == 0 else 0}"><animate attributeName="width" '
                 f'dur="{dur}s" repeatCount="indefinite" keyTimes="{";".join(map(num, times))}" values="{";".join(map(num, vals))}"/></rect></clipPath>')
        lines += f'<g clip-path="url(#c{i})">' + text(x, y, s, size, color, 500, MONO, f'textLength="{num(full)}"') + "</g>"
    ct.append(1); cx.append(0)
    lines += (f'<g><animateTransform attributeName="transform" type="translate" dur="{dur}s" repeatCount="indefinite" keyTimes="{";".join(map(num, ct))}" '
              f'values="{";".join(num(v) + " 0" for v in cx)}"/><rect x="{x+3}" y="{y-size*.88:.0f}" width="{size*.52:.0f}" height="{size*1.15:.0f}" fill="{cursor}" style="animation:blink 1s infinite"/></g>')
    return f"<defs>{defs}</defs>{lines}"


def comet(path, length, start, speed, loop, color, w=2, tail=110, glow=0):
    """A streak of light along a path: a bright head, and a tail that follows every bend."""
    out, end = "", start + length / speed
    k = lambda *v: ";".join(num(min(x / loop, 1)) for x in v)
    for part, op, thick in ((.08, glow, 5), (.17, glow, 4.2), (.28, glow, 3.4), (.42, glow, 2.6), (.60, glow, 1.8), (1, .12, .6), (.62, .22, .75), (.34, .45, .9), (.12, 1, 1)):
        if not op:
            continue
        n = tail * part
        out += (f'<path d="{path}" fill="none" stroke="{color}" stroke-width="{w*thick:.1f}" stroke-opacity="{op}" stroke-linecap="round" stroke-dasharray="{n:.0f} {length+n+60:.0f}" stroke-dashoffset="{n+9:.0f}">'
                f'<animate attributeName="stroke-dashoffset" dur="{loop}s" repeatCount="indefinite" keyTimes="0;{k(start-9/speed, start+(length+n)/speed)};1" values="{n+9:.0f};{n+9:.0f};{-length:.0f};{-length:.0f}"/></path>')
    out += (f'<g><circle r="{w*4:.0f}" fill="url(#head)"/><animateMotion dur="{loop}s" repeatCount="indefinite" calcMode="linear" keyTimes="0;{k(start, end)};1" keyPoints="0;0;1;1" path="{path}"/></g>')
    last = start + (length + tail) / speed
    return (f'<g opacity="0">{out}<animate attributeName="opacity" dur="{loop}s" repeatCount="indefinite" keyTimes="0;{k(start, start+.18, end-.25, last)};1" values="0;0;1;.9;0;0"/></g>')


def beam(w, h, r, loop, color, tail=170):
    """A small light that runs around the edge of a card."""
    length = 2 * (w + h - 4 * r) + 2 * math.pi * r
    out = ""
    for part, op in ((1, .22), (.55, .35), (.2, .9)):
        n = tail * part
        out += (f'<rect x=".75" y=".75" width="{w-1.5}" height="{h-1.5}" rx="{r}" fill="none" stroke="{color}" stroke-opacity="{op}" stroke-width="1.5" stroke-dasharray="{n:.0f} {length-n:.1f}">'
                f'<animate attributeName="stroke-dashoffset" dur="{loop}s" repeatCount="indefinite" values="{n:.0f};{n-length:.1f}"/></rect>')
    return out


def bent_light(cx, cy, px=39.0, heading=16, leave=52):
    """The path of a light ray that circles the black hole once and escapes.

    It obeys the same equation as the picture (see blackhole.py). The aim b is searched
    so that the ray leaves in the wanted direction: a hair closer and it would fall in.
    """
    def run(b):
        a = math.radians(heading)
        d, side = (math.cos(a), math.sin(a)), (math.sin(a), -math.cos(a))
        x, y, vx, vy = -9 * d[0] + b * side[0], -9 * d[1] + b * side[1], *d
        h2, turned, pts = (x * vy - y * vx) ** 2, 0.0, [(x, y)]
        while True:
            r = math.hypot(x, y)
            if r < 1.02:
                return None, pts
            if r > 9.2 and x * vx + y * vy > 0:
                return math.degrees(turned), pts
            dt, old = min(.05, .03 * r), math.atan2(vy, vx)
            f = -1.5 * h2 / r ** 5
            mx, my = vx + f * x * dt / 2, vy + f * y * dt / 2
            x, y = x + mx * dt, y + my * dt
            f = -1.5 * h2 / math.hypot(x, y) ** 5
            vx, vy = mx + f * x * dt / 2, my + f * y * dt / 2
            turned += (math.atan2(vy, vx) - old + math.pi) % (2 * math.pi) - math.pi
            pts.append((x, y))
    lo, hi, want = 2.55, 3.4, 360 + leave - heading
    for _ in range(60):
        mid = (lo + hi) / 2
        turned, _pts = run(mid)
        if turned is None or turned > want:
            lo = mid
        else:
            hi = mid
    pts = [(cx + x * px, cy + y * px) for x, y in run(hi)[1][::5]]
    length = sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))
    return "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in pts), length


def hero(t, small=False):
    """The header. small=True is the taller version for phones."""
    W, H, FW, FH, COLS, ROWS, FPS = *((440, 458) if small else (860, 300)), 540, 338, 2, 32, 15
    strip = base64.b64encode((HERE / "blackhole.webp").read_bytes()).decode()
    k, cy = 300 / FH, 150
    vw = FW * k
    left = 220 - .53 * vw if small else W - vw
    cx = left + .53 * vw                                    # centre of the black hole
    r = random.Random(4)
    lines = [(300, 446)] if small else [(62, 114), (126, 153), (162, 184), (230, 252)]
    sky = [(r.uniform(10, W - 10 if small else 480), r.uniform(8, H - 8)) for _ in range(150)]
    sky = [(x, y) for x, y in sky if (not any(a < y < b for a, b in lines) or x < 16 or x > 470)        # none behind the words
           and ((x - cx) / 215) ** 2 + ((y - cy) / 95) ** 2 > 1]                                       # and none in front of the disk
    stars = "".join(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r.choice([.7, .8, 1, 1.4])}" fill="{r.choice(["#FFFFFF", "#CFE0FF", "#FFE2A6"])}" '
                    f'style="animation:pulse {r.uniform(2.5, 6):.1f}s ease-in-out {-r.uniform(0, 6):.1f}s infinite"/>' for x, y in sky[:75])
    # a few bright stars that flare now and then, with the spikes a telescope mirror gives them
    spike = "M0 -{0}L.9 -.9L{0} 0L.9 .9L0 {0}L-.9 .9L-{0} 0L-.9 -.9Z"
    sparks = "".join(f'<g transform="translate({x} {y})"><g class="k" style="animation-duration:{d}s;animation-delay:-{o}s"><circle r="{n*.75:.0f}" fill="url(#halo)"/><path d="{spike.format(n)}" fill="#FFFFFF"/>'
                     f'<path d="{spike.format(round(n*.5, 1))}" transform="rotate(45)" fill="#FFFFFF" opacity=".7"/></g></g>'
                     for x, y, n, d, o in (((404, 40, 13, 8, 2), (30, 262, 10, 11, 6)) if small else ((812, 46, 15, 8, 2), (352, 268, 11, 11, 7), (26, 34, 10, 9.5, 4.5))))
    loop, line = 18, lambda x0, y0, x1, y1: (f"M{x0} {y0}L{x1} {y1}", math.dist((x0, y0), (x1, y1)))
    ray, length = bent_light(cx, cy)
    if small:
        falls = comet(*line(-10, 214, 150, 296), 1.4, 330, loop, "#FFFFFF", 1.8, 90) + comet(*line(452, 210, 330, 290), 12.2, 230, loop, "#FFE0A0", 1.6, 70)
    else:
        falls = (comet(*line(96, -12, 520, 60), 1.2, 520, loop, "#FFFFFF", 2.1, 130) + comet(*line(408, 200, 612, 304), 11.4, 360, loop, "#BFD8FF", 1.7, 90)
                 + comet(*line(874, 190, 690, 300), 14.6, 250, loop, "#FFE0A0", 1.7, 80))
    falls += comet(ray, length, 5.2, 400, loop, "#FFF9EA", 2.4, 230, glow=.09)
    glow = (f'<circle cx="{cx:.0f}" cy="{cy}" r="200" fill="url(#warm)" class="g"/>'
            f'<ellipse cx="{cx-80:.0f}" cy="{cy+14}" rx="118" ry="1.5" fill="url(#flare)" class="f"/><ellipse cx="{cx-80:.0f}" cy="{cy+14}" rx="46" ry="22" fill="url(#flare)" class="f"/>')
    fades = "" if small else (f'<rect x="{left-1:.1f}" width="130" height="{H}" fill="url(#fl)"/><rect x="{W-50}" width="50" height="{H}" fill="url(#fr)"/>')
    x, y = (20, (342, 376, 407, 438)) if small else (38, (104, 146, 178, 246))
    body = (f'<defs><clipPath id="r"><rect width="{W}" height="{H}" rx="18"/></clipPath>'
            f'<linearGradient id="fl"><stop stop-color="{t["bg"]}"/><stop offset="1" stop-color="{t["bg"]}" stop-opacity="0"/></linearGradient>'
            f'<linearGradient id="fr" x1="1" x2="0"><stop stop-color="{t["bg"]}"/><stop offset="1" stop-color="{t["bg"]}" stop-opacity="0"/></linearGradient>'
            f'<radialGradient id="head"><stop stop-color="#FFFFFF"/><stop offset=".22" stop-color="#FFF7E0" stop-opacity=".9"/><stop offset=".45" stop-color="#FFE7AE" stop-opacity=".25"/><stop offset="1" stop-color="#FFE7AE" stop-opacity="0"/></radialGradient>'
            f'<radialGradient id="halo"><stop stop-color="#DCE9FF" stop-opacity=".55"/><stop offset="1" stop-color="#DCE9FF" stop-opacity="0"/></radialGradient>'
            f'<radialGradient id="warm"><stop offset=".24" stop-color="#FFA94D" stop-opacity="0"/><stop offset=".36" stop-color="#FFA94D" stop-opacity=".26"/><stop offset=".62" stop-color="#FF8A3D" stop-opacity=".09"/><stop offset="1" stop-color="#FF8A3D" stop-opacity="0"/></radialGradient>'
            f'<radialGradient id="flare"><stop stop-color="#FFF3D6" stop-opacity=".95"/><stop offset=".4" stop-color="#FFC978" stop-opacity=".35"/><stop offset="1" stop-color="#FFB45A" stop-opacity="0"/></radialGradient>'
            f'<radialGradient id="mist"><stop stop-color="#3D64C4" stop-opacity=".26"/><stop offset="1" stop-color="#3D64C4" stop-opacity="0"/></radialGradient>'
            f'<linearGradient id="n" gradientUnits="userSpaceOnUse" x1="0" x2="240" y1="0" y2="60"><stop stop-color="{t["text"]}"/><stop offset=".5" stop-color="{t["gold"]}"/><stop offset="1" stop-color="{t["text"]}"/>'
            f'<animateTransform attributeName="gradientTransform" type="translate" values="-260 0;620 0;620 0" keyTimes="0;.45;1" dur="7s" repeatCount="indefinite"/></linearGradient></defs>'
            f'<g clip-path="url(#r)"><rect width="{W}" height="{H}" fill="{t["bg"]}"/>'
            f'<svg x="{left:.1f}" y="0" width="{vw:.1f}" height="300" viewBox="0 0 {FW} {FH}"><g class="fx"><g class="fy">'
            f'<image width="{FW*COLS}" height="{FH*ROWS}" href="data:image/webp;base64,{strip}"/></g></g></svg>'
            f'{fades}<ellipse cx="{W*.16:.0f}" cy="{H}" rx="330" ry="150" fill="url(#mist)"/>{stars}{glow}{sparks}{falls}</g>'
            + text(x, y[0], "Mohammad Zunayed", 43 if small else 46, "url(#n)", 700, extra=f'textLength="{400 if small else 426}" lengthAdjust="spacingAndGlyphs"')
            + text(x, y[1], "I teach computers to look closer", 21, t["text"], 600)
            + typed(ENDINGS, x, y[2], 15.5, 9.2, 20, t["gold"], t["steel"])
            + text(x, y[3], "Final-year CSE student, BUBT, Dhaka", 15.5, t["mute"])
            + f'<rect x=".5" y=".5" width="{W-1}" height="{H-1}" rx="17.5" fill="none" stroke="{t["line"]}"/>' + beam(W, H, 17.5, 11, "#FFD98A"))
    row = ROWS / FPS
    css = (f"@keyframes fy{{to{{transform:translateY(-{FH*ROWS}px)}}}}@keyframes fx{{0%{{transform:translateX(0)}}50%,100%{{transform:translateX(-{FW}px)}}}}"
           f".fy{{animation:fy {row:.4f}s steps({ROWS}) infinite}}.fx{{animation:fx {row*2:.4f}s step-end infinite}}"
           "@keyframes k{0%,100%{opacity:.25;transform:scale(.55)}12%{opacity:1;transform:scale(1)}30%{opacity:.35;transform:scale(.65)}}.k{animation:k 9s ease-in-out infinite}"
           "@keyframes g{0%,100%{opacity:.45}50%{opacity:1}}.g{animation:g 7s ease-in-out infinite}@keyframes f{0%,100%{opacity:.05}50%{opacity:.55}}.f{animation:f 7s ease-in-out infinite}")
    return svg(W, H, "Mohammad Zunayed. I teach computers to look closer. Final-year CSE student at BUBT, Dhaka. A black hole with a glowing disk turns in the background while light bends around it.", body, css)


# ---------------------------------------------------------------- four pictures made of dots
SCENES = [
    ("The smallest details", ["Finding early signs of diabetic eye disease", "in photographs, and grading them from 0 to 4."], "Diabetic Retinopathy Grading"),
    ("What is inside a medicine", ["Finding a medicine, other brands with the", "same ingredient, and a pharmacy nearby."], "HealthBridge BD"),
    ("Pictures that never leave the hospital", ["A design in which the model travels between", "hospitals and the pictures stay where they are."], "FEDMED-X"),
    ("Code, line by line", ["Practising English, and getting feedback", "on your code from a language model."], "LexiCode"),
]
GROUPS, EACH = 6, 360           # six colours of dots, the same dots in every scene


def dot_scenes():
    """Four solid shapes as clouds of dots. Returns, for each scene, one (EACH, 3) array per colour."""
    import numpy as np
    g = np.random.default_rng(328)
    turn = lambda n: g.uniform(0, 2 * np.pi, n)
    join = lambda *a: np.concatenate(a)[:EACH]

    def line(n, *pts):                      # dots spread evenly along a line through some points
        pts = np.array(pts, float)
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
        u = (np.arange(n) + g.random(n)) / n * d[-1]
        return np.stack([np.interp(u, d, pts[:, k]) for k in range(pts.shape[1])], 1)

    def flat(xy, z=0.0, j=.012):            # put 2D dots in space
        return np.c_[xy + g.normal(0, j, xy.shape), np.zeros(len(xy)) + z]

    # a neural network: a patch of the picture, two layers, and five grades of which one is chosen
    ringed = lambda x, r, turn_: [(x, r * np.cos(q + turn_), r * np.sin(q + turn_)) for q in np.arange(6) / 6 * 2 * np.pi]
    patch = [(-1.42, .46 * (i // 3 - 1), .46 * (i % 3 - 1)) for i in range(9)]
    one, two, grade = ringed(-.50, .74, .2), ringed(.44, .74, .7), [(1.36, .92 - .46 * i, 0) for i in range(5)]
    def node(n, c, r):
        q = g.normal(0, 1, (n, 3)); return np.array(c) + q / np.linalg.norm(q, axis=1)[:, None] * r
    def threads(n, a, b, many):             # some of the connections between two layers
        pairs = [(p, q) for p in a for q in b]
        pick = [pairs[i] for i in g.permutation(len(pairs))[:many]]
        return np.concatenate([line(n // many, p, q) for p, q in pick])
    best = grade[3]
    way = [line(38, patch[5], one[0]), line(38, one[0], two[2]), line(40, two[2], best), line(38, patch[2], one[4]), line(38, one[4], two[2])]
    net = [np.concatenate([node(30, c, .105) for c in one + two]), threads(EACH, patch, one, 30), np.r_[np.concatenate(way), node(EACH - 192, best, .15)],
           threads(EACH, two, grade, 24), np.r_[np.concatenate([node(26, c, .085) for c in patch]), np.concatenate([node(31, c, .085) for c in grade if c != best]), node(2, best, .15)], threads(EACH, one, two, 30)]

    # a capsule, tilted: one solid half, one clear half with grains in it
    def shell(n, a, b):                     # surface of a rounded rod between a and b along x
        x, t = a + (b - a) * (np.arange(n) + g.random(n)) / n, turn(n)
        r = .52 * np.sqrt(np.clip(1 - (np.clip(np.abs(x) - .80, 0, None) / .52) ** 2, 0, 1))
        return np.stack([x, r * np.cos(t), r * np.sin(t)], 1)
    ball = g.normal(0, 1, (EACH, 3)); ball *= (.36 * g.random(EACH) ** (1 / 3) / np.linalg.norm(ball, axis=1))[:, None]
    t = turn(EACH)
    seam = np.stack([np.r_[np.full(200, .0), np.full(160, .055)], .545 * np.cos(t), .545 * np.sin(t)], 1)
    a, tilt = np.radians(28), None
    tilt = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]])
    pill = [q @ tilt.T for q in (shell(EACH, .03, 1.32), shell(EACH, -1.32, -.05), shell(EACH, -1.32, -.05), seam, shell(EACH, .03, 1.32), ball * [1.5, 1, 1] - [.62, 0, 0])]

    # a shield with a cross: medical pictures that stay private
    v = np.linspace(0, 1, 80)
    side = np.stack([.86 * (1 - np.clip((v - .22) / .78, 0, 1) ** 2.3), .90 - 1.95 * v], 1)
    w = np.linspace(-.86, .86, 60)
    top = np.stack([w, .90 + .13 * np.cos(w / .86 * np.pi / 2) ** 2], 1)
    edge = np.concatenate([top, side, side[::-1] * [-1, 1]])
    cross = np.array([(-.15, .50), (.15, .50), (.15, .19), (.46, .19), (.46, -.11), (.15, -.11), (.15, -.42), (-.15, -.42), (-.15, -.11), (-.46, -.11), (-.46, .19), (-.15, .19), (-.15, .50)])
    def filled(n):
        q = g.uniform(-.46, .46, (n * 6, 2)) + [0, .04]
        q = q[(np.abs(q[:, 0]) < .15) & (q[:, 1] > -.42) & (q[:, 1] < .50) | (q[:, 1] > -.11) & (q[:, 1] < .19)]
        return q[:n]
    inner = edge * .86 + [0, .005]
    body = g.uniform(-1, 1, (3000, 2)) * [.7, .95] + [0, -.05]
    body = body[(np.abs(body[:, 0]) < np.interp(-body[:, 1], -side[:, 1], side[:, 0]) * .80) & ((np.abs(body) > [.52, .50]).any(1))]
    shield = [flat(filled(EACH), .16, 0), flat(filled(EACH), -.02, 0), np.r_[flat(line(190, *edge), .14), flat(line(170, *edge), .08)],
              np.r_[flat(line(200, *cross), .19, .006), flat(line(160, *cross), .0, .006)], flat(line(EACH, *inner), .15),
              np.r_[flat(line(160, *edge), -.14), flat(body[:200], -.06)]]

    # </> with thickness
    def bar(n, *p):                         # a thick stroke with a front, a back and sides
        q = np.c_[line(n, *p), np.zeros(n)]
        d = np.gradient(q[np.argsort(np.arange(n))], axis=0)[:, :2]; d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
        o = g.uniform(-1, 1, n); o = np.where(g.random(n) < .55, np.sign(o), o) * .085
        return q + np.c_[-d[:, 1] * o, d[:, 0] * o, g.choice([-.16, .16], n) + g.normal(0, .012, n)]
    left, right, slash = ((-.62, .66), (-1.36, 0), (-.62, -.66)), ((.62, .66), (1.36, 0), (.62, -.66)), ((.30, .92), (-.30, -.92))
    spine = lambda n, p: np.c_[line(n, *p), g.uniform(-.16, .16, n)]
    code = [bar(EACH, *left), bar(EACH, *right), bar(EACH, *slash), np.r_[bar(180, *left), bar(180, *right)], np.r_[spine(130, left), spine(130, right), spine(100, slash)],
            np.r_[bar(270, *slash), np.c_[g.normal(0, 1, (90, 2)) * [.9, .5], g.normal(0, .5, 90)]]]
    return [net, pill, shield, code]


def closer(t, small=False):
    """Four things I look closer at. The same dots fly from one shape to the next.

    Every colour is a single path whose thousands of numbers are animated together,
    so the browser moves 2,160 dots with six animations.
    """
    import numpy as np
    W, H, cx, cy, size = (440, 502, 220, 142, 112) if small else (860, 312, 636, 158, 120)
    HOLD, FLY, n = 3.6, 1.5, len(SCENES)
    D = n * (HOLD + FLY)
    g = np.random.default_rng(5)
    k = lambda *v: ";".join(num(x / D) for x in v)
    scenes = dot_scenes()
    colors = [("#7FB0F5", "#F2C35B", "#FFFFFF", "#F2C35B"), ("#4F83DB", "#7FB0F5", "#DCE8FF", "#7FB0F5"), ("#F2C35B", "#9CC2F8", "#F2C35B", "#FFFFFF"),
              ("#C9923A", "#FFFFFF", "#FFF0C2", "#C9DCFF"), ("#FFFFFF", "#FFE2A0", "#7FB0F5", "#C9923A"), ("#8FA9D9", "#FFFFFF", "#5B80C4", "#6D8FD0")]
    # dots that lie at the same angle in two shapes are matched, so that they flow instead of jumping about
    for c in range(GROUPS):
        for s in range(n):
            q = scenes[s][c]
            scenes[s][c] = q[np.argsort(np.arctan2(q[:, 1], q[:, 0]) + g.normal(0, .25, len(q)))]

    def flat(q, yaw, pitch):
        a, b, c, d = math.cos(yaw), math.sin(yaw), math.cos(pitch), math.sin(pitch)
        x, z = q[:, 0] * a + q[:, 2] * b, -q[:, 0] * b + q[:, 2] * a
        y, z = q[:, 1] * c - z * d, q[:, 1] * d + z * c
        f = size * 5.2 / (5.2 - z)
        return np.stack([cx + x * f, cy - y * f], 1)

    def path(xy):
        xy = np.round(xy).astype(int)
        step = np.diff(xy, axis=0, prepend=[[0, 0]])
        return "M" + "m".join(f"{a}{b}h0" if b < 0 else f"{a} {b}h0" for a, b in step)

    dots = ""
    swing = (.52, .34, .30, .50)
    for c in range(GROUPS):
        late = (c % 3) * .10                                # the colours leave one after another
        times, shapes, ease = [], [], []
        for s in range(n):
            at, q, nxt = s * (HOLD + FLY), scenes[s][c], scenes[(s + 1) % n][c]
            steps = 5
            for i in range(steps):
                u = i / (steps - 1)
                times.append(at + u * (HOLD - .3) + (late if i == steps - 1 else 0) + (late if i == 0 and s else 0) * 1.0)
                shapes.append(flat(q, swing[s] * (2 * u - 1), .10 * math.sin(u * math.pi)))
                ease.append("0 0 1 1" if i < steps - 1 else ".55 0 .85 .55")
            # half way, the cloud is wound up like a galaxy
            a, b = flat(q, swing[s], 0), flat(nxt, -swing[(s + 1) % n], 0)
            mid = (a + b) / 2 - [cx, cy]
            turn, grow = g.uniform(.35, 1.25, len(mid)), g.uniform(.72, 1.28, len(mid))
            co, si = np.cos(turn), np.sin(turn)
            mid = np.stack([(mid[:, 0] * co - mid[:, 1] * si) * grow, (mid[:, 0] * si + mid[:, 1] * co) * grow], 1)
            times.append(at + HOLD - .3 + late + (FLY + .3) * .46)
            shapes.append(mid + [cx, cy]); ease.append(".15 .45 .45 1")
        times.append(D); shapes.append(shapes[0])
        vals = ";".join(path(q) for q in shapes)
        cols = [colors[c][s % n] for s in range(n + 1)]
        ct, cv = [0], [cols[0]]
        for s in range(n):
            at = s * (HOLD + FLY)
            ct += [at + HOLD, at + HOLD + FLY * .8]; cv += [cols[s], cols[s + 1]]
        ct.append(D); cv.append(cols[n])
        wide = (2.3, 2.1, 2.2, 1.9, 2.0, 1.7)[c]
        dots += (f'<path d="{path(shapes[0])}" fill="none" stroke="{cols[0]}" stroke-width="{wide}" stroke-linecap="round" stroke-opacity="{(.95, .85, .95, .8, .9, .6)[c]}">'
                 f'<animate attributeName="d" dur="{D}s" repeatCount="indefinite" calcMode="spline" keyTimes="{k(*times)}" keySplines="{";".join(ease)}" values="{vals}"/>'
                 f'<animate attributeName="stroke" dur="{D}s" repeatCount="indefinite" keyTimes="{k(*ct)}" values="{";".join(cv)}"/></path>')

    x, y = (24, 292) if small else (38, 60)
    words, bars = "", ""
    for s, (head, lines, name) in enumerate(SCENES):
        a, b = s * (HOLD + FLY), s * (HOLD + FLY) + HOLD + .35
        # the last words leave just before the loop starts again
        on = (f'<animate attributeName="opacity" dur="{D}s" repeatCount="indefinite" keyTimes="{k(0, .35, b - .35, b, D) if not s else k(0, a - .35, a + .15, b - .35, b, D)}" values="{"0;1;1;0;0" if not s else "0;0;1;1;0;0"}"/>'
              f'<animateTransform attributeName="transform" type="translate" dur="{D}s" repeatCount="indefinite" calcMode="spline" keyTimes="{k(0, .5, b - .35, b, D) if not s else k(0, a - .35, a + .3, b - .35, b, D)}" '
              f'keySplines="{";".join([".2 .7 .3 1"] * (4 if not s else 5))}" values="{"0 12;0 0;0 0;0 -8;0 -8" if not s else "0 12;0 12;0 0;0 0;0 -8;0 -8"}"/>')
        two = head if width(head, 27) < 390 else None
        heads = [head] if two else ["Pictures that never", "leave the hospital"]
        words += f'<g opacity="{0 if s else 1}">{on}' + "".join(text(x, y + 44 + j * 33, h, 27, t["text"], 700) for j, h in enumerate(heads))
        base = y + 44 + len(heads) * 33
        words += "".join(text(x, base + 2 + j * 23, q, 16, t["mute"]) for j, q in enumerate(lines)) + text(x, base + 58, name, 15, t["gold"], 600) + "</g>"
        bw = (W - 2 * x - 3 * 8) / 4 if small else 86
        bx, by = x + s * (bw + 8), H - (24 if small else 40)
        full = k(0, max(a, .001), a + HOLD + FLY - .05, D) if s < n - 1 else k(0, a, D - .02, D)
        bars += (f'<rect x="{bx:.1f}" y="{by}" width="{bw:.1f}" height="4" rx="2" fill="#FFFFFF" fill-opacity=".14"/><rect x="{bx:.1f}" y="{by}" width="0" height="4" rx="2" fill="{t["gold"]}">'
                 f'<animate attributeName="width" dur="{D}s" repeatCount="indefinite" keyTimes="{full}" values="0;0;{bw:.1f};{bw:.1f}"/></rect>')
    r = random.Random(21)
    sky = [(r.uniform(10, W - 10), r.uniform(10, H - 10)) for _ in range(90)]
    dust = "".join(f'<circle cx="{a:.0f}" cy="{b:.0f}" r="{r.choice([.7, 1, 1.2])}" fill="#CFE0FF" style="animation:pulse {r.uniform(3, 7):.1f}s ease-in-out {-r.uniform(0, 7):.1f}s infinite"/>' for a, b in sky if a > 430 or b > 280 or b < 36)
    body = (f'<defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#0E1A3A"/><stop offset=".55" stop-color="{t["bg"]}"/><stop offset="1" stop-color="#0D1738"/></linearGradient>'
            f'<radialGradient id="aura"><stop stop-color="#4A78D6" stop-opacity=".30"/><stop offset=".6" stop-color="#3A5FB8" stop-opacity=".09"/><stop offset="1" stop-color="#3A5FB8" stop-opacity="0"/></radialGradient></defs>'
            f'<rect x=".5" y=".5" width="{W-1}" height="{H-1}" rx="17.5" fill="url(#bg)" stroke="{t["line"]}"/>'
            f'<ellipse cx="{cx}" cy="{cy}" rx="{size*1.9:.0f}" ry="{size*1.25:.0f}" fill="url(#aura)"/>{dust if not small else ""}{dots}'
            + text(x, y - 6, "What I look closer at", 14.5, t["steel"], 600) + words + bars)
    alt = "Four things I look closer at, drawn with flying dots. " + " ".join(f"{h}: {' '.join(l)} ({p})." for h, l, p in SCENES)
    return svg(W, H, alt, body)


# ---------------------------------------------------------------- cards
def icon(kind, t):
    b, g, m = t["gold"], t["steel"], t["line"]
    s = 'fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"'
    if kind == "pulse":
        d = "M2 24H13L18 11L26 37L31 24H46"
        return (f'<path d="{d}" {s} stroke="{m}"/><path d="{d}" {s} stroke="{g}" pathLength="100" stroke-dasharray="32 68">'
                f'<animate attributeName="stroke-dashoffset" from="100" to="0" dur="2.4s" repeatCount="indefinite"/></path>')
    if kind == "grade":                                                      # five steps, the light runs over them and stays on one
        out = ""
        for i in range(5):
            x, top = 5 + i * 9.5, 33 - i * 6.5
            a, z = i * .09, (.86 if i == 3 else i * .09 + .09)
            out += (f'<path d="M{x} 42V{top}" stroke="{m}" stroke-width="5.6" stroke-linecap="round"/><path d="M{x} 42V{top}" stroke="{b if i == 3 else g}" stroke-width="5.6" stroke-linecap="round" opacity="0">'
                    f'<animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;{a + .001:.3f};{a + .04:.3f};{z:.3f};{z + .07:.3f};1" dur="5s" repeatCount="indefinite"/></path>')
        return out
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
    ("healthbridge", "HealthBridge BD", "Team capstone, working prototype", "pulse",
     ["Helps people in Bangladesh find a medicine, a", "pharmacy or a doctor nearby, in Bangla or", "English. Runs on sample data."],
     ["Flutter", "FastAPI", "PostGIS", "Next.js"]),
    ("retinopathy", "Diabetic Retinopathy Grading", "Research, ongoing", "grade",
     ["Grades eye damage from 0 to 4 on photographs", "of the retina. Swin-Tiny reaches an out-of-fold", "QWK of 0.9104 on 2,929 images."],
     ["PyTorch", "timm", "Swin-Tiny"]),
    ("fedmedx", "FEDMED-X", "Research, first parts written", "fed",
     ["Hospitals learn together without sharing", "pictures. The network, loss and data loading are", "written. Federated training comes next."],
     ["Python", "PyTorch", "MedMNIST"]),
    ("lexicode", "LexiCode", "Team project, phone app", "code",
     ["Practise English for IELTS, and get structured", "feedback on your code from a language model."],
     ["Flutter", "Firebase", "Firestore"]),
    ("lifeos", "LifeOS Pro", "Web app, in development", "ring",
     ["A calm dashboard for planning study time, with", "a routine planner and a searchable library of", "resources."],
     ["Next.js", "TypeScript", "Zustand"]),
    ("portfolio", "zunayed.me", "My portfolio", "cube",
     ["Explore my work in plain words or in technical", "detail, with 3D scenes drawn by code."],
     ["Next.js", "React", "Three.js"]),
]


def card(p, t, i):
    _, name, kind, desc_kind, desc, tech = p
    body = (f'<g transform="translate(24 38)">{icon(desc_kind, t)}</g>'
            + text(86, 60, name, 18.5, t["text"], 650) + text(86, 80, kind, 13, t["gold"], 500)
            + "".join(text(24, 114 + j * 20, d, 14, t["mute"]) for j, d in enumerate(desc))
            + chips(tech, 24, 174, CW - 16, t)[0])
    return glass(CW, 230, f"{name}. {kind}. {' '.join(desc)} Built with {', '.join(tech)}.", body, hover=(i, len(PROJECTS)))


FACTS = [
    ("education", "Education", ["B.Sc. in CSE, BUBT", "Major in Data Science", "Graduating July 2027"], '<path d="M2 13L17 6L32 13L17 20Z"/><path d="M8 16V24Q17 30 26 24V16M32 13V23"/>'),
    ("research", "Research", ["Medical images and", "federated learning,", "two projects ongoing"], '<circle cx="14" cy="14" r="9"/><path d="M21 21L31 31"/><path d="M10 14H18M14 10V18"/>'),
    ("contest", "Competition", ["ICPC 2023 Asia Dhaka", "online preliminary,", "Honorable Mention"], '<path d="M9 4H25V13A8 8 0 0 1 9 13ZM9 7H3Q3 15 10 16M25 7H31Q31 15 24 16M17 21V27M10 30H24"/>'),
    ("work", "Experience", ["Exam Controller", "Science Coaching, Dhaka", "Since October 2023"], '<rect x="3" y="10" width="28" height="19" rx="3"/><path d="M12 10V5H22V10M3 18H31"/>'),
    ("goal", "Next goal", ["An MSc in AI or", "data science in Europe"], '<circle cx="17" cy="17" r="14"/><circle cx="17" cy="17" r="8"/><circle cx="17" cy="17" r="2"/>'),
    ("languages", "Languages", ["Bangla, first language", "English, professional"], '<path d="M4 5H30V23H16L9 30V23H4Z"/><path d="M10 12H24M10 17H19"/>'),
]


def fact(f, t, i):
    _, name, lines, art = f
    w = 274
    body = (f'<g transform="translate(20 38)" fill="none" stroke="{t["gold"] if i % 2 == 0 else t["steel"]}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">{art}</g>'
            + text(68, 61, name, 17, t["text"], 650) + "".join(text(20, 94 + j * 20, s, 14, t["mute"]) for j, s in enumerate(lines)))
    kind = ("gold", "steel")[i % 2]
    return glass(w, 168, f"{name}: {' '.join(lines)}", body, balls=((kind, 232, 24, 17), (("steel", "gold")[i % 2], 246, None, 9)), hover=(i, len(FACTS)))


# ---------------------------------------------------------------- live demos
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


DH = 336


def demo(t, title, sub, alt, body):
    dy = TOP - 2
    return glass(CW, DH + 16, alt, f'<g transform="translate(0 {dy})">' + text(22, 35, title, 16.5, t["text"], 650)
                 + text(CW - 22, 35, sub, 12.5, t["mute"], extra='text-anchor="end"')
                 + f'<path d="M5 50H{CW-5}" stroke="#FFFFFF" stroke-opacity=".12"/>{body}</g>',
                 balls=(("gold", 300, 21, 17), ("steel", 396, None, 13)))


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
    box = {"app": (20, 76, "Flutter app", "for patients"), "admin": (20, 176, "Next.js", "admin"),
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
    out += text(22, 254, "The design: 5 hospitals, 50 rounds, FedProx", 12.5, t["mute"])
    return demo(t, "Federated learning round", "FEDMED-X design", "Federated learning: five simulated hospitals train locally and share only model updates with a server, which returns a better model", out)


DEMOS = [("training", training), ("bfs", bfs), ("architecture", architecture), ("federated", federated)]


# ---------------------------------------------------------------- tech stack
STACK = [("Languages", ["Python", "C++", "JavaScript", "TypeScript", "Dart"]),
         ("AI and data", ["PyTorch", "scikit-learn", "OpenCV", "Flower", "timm", "Transformers"]),
         ("Web and mobile", ["React", "Next.js", "Three.js", "Tailwind CSS", "FastAPI", "Flutter", "Firebase"]),
         ("Data and tools", ["PostgreSQL", "Firestore", "Git", "GitHub"]),
         ("Learning now", ["Pandas", "NumPy", "C", "Node.js", "MySQL", "MongoDB", "Figma"])]
SH = 438


def sphere(t):
    """Skills on a turning 3D sphere: each word follows its own precomputed path."""
    words = [(w, k) for k, (_, ws) in enumerate(STACK[:4]) for w in ws]
    n, KEYS, D, R, cx, cy = len(words), 40, 26, 138, CW / 2, 226
    order = list(range(n)); random.Random(5).shuffle(order)
    out = ""
    ring = lambda rx, ry, a: f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" transform="rotate({a} {cx} {cy})" fill="none" stroke="{t["steel"]}" stroke-opacity=".22"/>'
    out += ring(R + 16, 40, -18) + ring(R + 16, 78, 42) + ring(R + 16, 60, 102)
    out += f'<circle cx="{cx}" cy="{cy}" r="58" fill="url(#core)"/>'
    for slot, idx in enumerate(order):
        word, k = words[idx]
        y = 1 - 2 * (slot + .5) / n
        rad, th = math.sqrt(1 - y * y), slot * math.pi * (3 - math.sqrt(5))
        px, pz = rad * math.cos(th), rad * math.sin(th)
        mv, sc, op = [], [], []
        for f in range(KEYS + 1):
            a = 2 * math.pi * f / KEYS
            x, z = px * math.cos(a) + pz * math.sin(a), -px * math.sin(a) + pz * math.cos(a)
            tilt = .38
            yy, zz = y * math.cos(tilt) - z * math.sin(tilt), y * math.sin(tilt) + z * math.cos(tilt)
            s = 2.6 / (2.6 - zz)
            mv.append(f"{cx + x*R*s*.86:.1f} {cy + yy*R*s*.86:.1f}")
            sc.append(f"{.62 + (zz+1)*.27:.2f}")
            op.append(f"{.16 + ((zz+1)/2)**1.6*.84:.2f}")
        loop = f'dur="{D}s" repeatCount="indefinite"'
        color = [t["gold"], "#FFFFFF", t["steel"], "#FFC98F", "#AFC0DE"][k]
        out += (f'<g transform="translate({mv[0]})"><animateTransform attributeName="transform" type="translate" {loop} values="{";".join(mv)}"/>'
                f'<g transform="scale({sc[0]})"><animateTransform attributeName="transform" type="scale" {loop} values="{";".join(sc)}"/>'
                f'<text y="6" text-anchor="middle" font-family="{SANS}" font-size="18" font-weight="650" fill="{color}" opacity="{op[0]}">{escape(word)}'
                f'<animate attributeName="opacity" {loop} values="{";".join(op)}"/></text></g></g>')
    body = (f'<defs><radialGradient id="core"><stop stop-color="{t["gold"]}" stop-opacity=".55"/><stop offset=".5" stop-color="{t["gold"]}" stop-opacity=".14"/><stop offset="1" stop-color="{t["gold"]}" stop-opacity="0"/></radialGradient></defs>' + out)
    return glass(CW, SH, "A turning sphere of the tools I use", body, balls=(("gold", 60, 24, 20), ("steel", 372, None, 14)))


def stack(t):
    body, y = "", 54
    for i, (name, items) in enumerate(STACK):
        c, end = chips(items, 24, y + 9, CW - 16, t, 12.5)
        body += text(24, y, name, 14.5, t["gold"] if i < 4 else t["steel"], 650) + c
        y = end + 22
    return glass(CW, SH, "Tools: " + ". ".join(f"{n}: {', '.join(v)}" for n, v in STACK), body, balls=(("steel", 340, 22, 18), ("gold", 24, None, 12)))


def button(label, t, i, primary=False):
    w = round(width(label, 14)) + 40
    fill, fg = ("url(#go)", t["on"]) if primary else ("url(#pane)", t["text"])
    body = (f'<defs><linearGradient id="go" x2="1" y2="1"><stop stop-color="#FFE9AE"/><stop offset="1" stop-color="#E0A93E"/></linearGradient>'
            f'<linearGradient id="pane" y2="1" x2="0"><stop stop-color="#24376A"/><stop offset="1" stop-color="#0D1733"/></linearGradient>'
            f'<linearGradient id="sh"><stop stop-color="#FFFFFF" stop-opacity="0"/><stop offset=".5" stop-color="#FFFFFF" stop-opacity=".5"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>'
            f'<clipPath id="r"><rect width="{w}" height="38" rx="12"/></clipPath></defs>'
            f'<rect x=".75" y=".75" width="{w-1.5}" height="36.5" rx="11.3" fill="{fill}" stroke="#FFFFFF" stroke-opacity=".28"/>'
            f'<g clip-path="url(#r)"><path d="M0 0H26L12 38H-14Z" fill="url(#sh)" opacity=".8"><animateTransform attributeName="transform" type="translate" dur="7s" repeatCount="indefinite" '
            f'keyTimes="0;{num(.05+i*.06)};{num(.17+i*.06)};1" values="-40 0;-40 0;{w+20} 0;{w+20} 0"/></path></g>'
            + text(w / 2, 24, label, 14, fg, 600, extra='text-anchor="middle"'))
    return svg(w, 38, label, body)


# ---------------------------------------------------------------- contribution city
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


def activity(cal, t, small=False):
    """Every day of the last year is a tile; days with contributions are buildings.

    small=True is the version for phones, which shows the last half year.
    """
    W, H, ox, oy = (440, 292, 64, 138) if small else (860, 340, 78, 116)
    wx, wy, dx, dy = 13.7, 2.75, -7.6, 6.1          # screen steps for one week and one day
    weeks = cal["weeks"]
    days = [d for w in weeks for d in w["contributionDays"]]
    counts = sorted(d["contributionCount"] for d in days if d["contributionCount"])
    q = [counts[int(len(counts) * f)] for f in (.25, .5, .75)] if counts else [1, 2, 3]
    level = lambda n: 0 if not n else 1 + sum(n > v for v in q)
    peak = max(counts, default=1)
    shade = lambda c, k: "#" + "".join(f"{int(int(c[i:i+2], 16) * k):02X}" for i in (1, 3, 5))
    pt = lambda x, y: f"{x:.1f} {y:.1f}"
    ground, city, defs, months, last = "", "", "", "", None
    for i, w in enumerate(weeks[-26:] if small else weeks):
        first = date.fromisoformat(w["contributionDays"][0]["date"])
        if first.month != last:
            if last is not None or first.day < 15:
                months += text(f"{ox+i*wx+7*dx+4:.0f}", f"{oy+i*wy+7*dy+17:.0f}", first.strftime("%b"), 12.5, t["mute"])
            last = first.month
        for d in w["contributionDays"]:
            n, k = d["contributionCount"], d["weekday"]
            x, y = ox + i * wx + k * dx, oy + i * wy + k * dy
            a, b = .86, .84                          # leave streets between the blocks
            A, B, C, E = (x, y), (x + wx * a, y + wy * a), (x + wx * a + dx * b, y + wy * a + dy * b), (x + dx * b, y + dy * b)
            c = t["heat"][level(n)]
            ground += f'<path d="M{pt(*A)}L{pt(*B)}L{pt(*C)}L{pt(*E)}Z" fill="{t["heat"][0]}"/>'
            if not n:
                continue
            h = 12 + math.sqrt(n / peak) * 84
            up = lambda p: (p[0], p[1] - h)
            cid = f"k{i}_{k}"
            defs += f'<clipPath id="{cid}"><path d="M{pt(E[0]-1, E[1])}L{pt(*C)}L{pt(B[0]+1, B[1])}V{B[1]-h-20:.1f}H{E[0]-1:.1f}Z"/></clipPath>'
            lights = "".join(f'<path d="M{pt(E[0]+(C[0]-E[0])*.18, E[1]-v+.4)}L{pt(E[0]+(C[0]-E[0])*.82, E[1]-v+(C[1]-E[1])*.64+.4)}" stroke="#FFF3CC" stroke-opacity=".55" stroke-width="1.3"/>' for v in range(9, int(h) - 3, 8))
            city += (f'<g clip-path="url(#{cid})"><g class="b" style="--h:{h*.62:.0f}px;animation-delay:{i*.075-9:.2f}s">'
                     f'<path d="M{pt(*E)}L{pt(*C)}L{pt(*up(C))}L{pt(*up(E))}Z" fill="{shade(c, .62)}"/>'
                     f'<path d="M{pt(*C)}L{pt(*B)}L{pt(*up(B))}L{pt(*up(C))}Z" fill="{shade(c, .4)}"/>{lights}'
                     f'<path d="M{pt(*up(A))}L{pt(*up(B))}L{pt(*up(C))}L{pt(*up(E))}Z" fill="{c}"/></g></g>')
    active = sum(d["contributionCount"] > 0 for d in days)
    r = random.Random(3)
    sky = [(r.uniform(12, W - 12), r.uniform(10, 150)) for _ in range(40 if small else 66)]
    stars = "".join(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r.choice([.7, 1, 1.3])}" fill="#CFE0FF" style="animation:pulse {r.uniform(3, 7):.1f}s ease-in-out {-r.uniform(0, 7):.1f}s infinite"/>'
                    for x, y in sky if not (24 < y < 72 and x < (410 if small else 350)))
    body = (f'<defs>{defs}<linearGradient id="sky" x2="0" y2="1"><stop stop-color="{t["bg"]}"/><stop offset="1" stop-color="#14224A"/></linearGradient></defs>'
            f'<rect x=".5" y=".5" width="{W-1}" height="{H-1}" rx="18" fill="url(#sky)" stroke="{t["line"]}"/>{stars}'
            + text(28, 42, f'{cal["totalContributions"]} contributions in the last year', 19, t["text"], 650)
            + text(28, 64, f"{active} active days, up to {peak} in one day" + (". The last six months:" if small else ""), 14, t["mute"])
            + ground + city + months)
    css = "@keyframes wave{0%,22%,100%{transform:none}11%{transform:translateY(var(--h))}}.b{animation:wave 9s ease-in-out infinite}"
    return svg(W, H, f'A city of {cal["totalContributions"]} contributions in the last year on {active} active days. Each building is one day.', body, css)


def save(name, content):
    (OUT / f"{name}.svg").write_text(content, encoding="utf8", newline="\n")


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    cal = calendar()
    save("activity", activity(cal, T))
    save("activity-small", activity(cal, T, small=True))
    if "--activity" not in sys.argv:
        save("header", hero(T))
        save("header-small", hero(T, small=True))
        save("closer", closer(T))
        save("closer-small", closer(T, small=True))
        for i, f in enumerate(FACTS):
            save("fact-" + f[0], fact(f, T, i))
        for name, fn in DEMOS:
            save("demo-" + name, fn(T))
        for i, p in enumerate(PROJECTS):
            save("project-" + p[0], card(p, T, i))
        save("sphere", sphere(T))
        save("stack", stack(T))
        for i, n in enumerate(("Portfolio", "CV", "LinkedIn", "Kaggle", "ResearchGate", "Behance", "Email")):
            save("link-" + n.lower(), button(n, T, i, n == "Portfolio"))
