'use strict';
// The name in gold. Every letter is an outline with a thickness, and each can also break into shards.

const arc = (cx, cy, rx, ry, from, to, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) * Math.PI / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
const GLYPHS = {
  Z: [.80, [[0, 1], [.80, 1], [.80, .79], [.30, .22], [.80, .22], [.80, 0], [0, 0], [0, .21], [.50, .78], [0, .78]]],
  U: [.80, [[0, 1], ...arc(.40, .39, .40, .39, 180, 360), [.80, 1], [.57, 1], ...arc(.40, .40, .17, .185, 360, 180), [.23, 1]]],
  N: [.86, [[0, 0], [0, 1], [.23, 1], [.63, .40], [.63, 1], [.86, 1], [.86, 0], [.63, 0], [.23, .60], [.23, 0]]],
  A: [.98, [[0, 0], [.345, 1], [.635, 1], [.98, 0], [.73, 0], [.668, .19], [.312, .19], [.25, 0]], [[.372, .375], [.608, .375], [.49, .745]]],
  Y: [.94, [[0, 1], [.265, 1], [.47, .635], [.675, 1], [.94, 1], [.587, .42], [.587, 0], [.353, 0], [.353, .42]]],
  E: [.70, [[0, 0], [0, 1], [.70, 1], [.70, .785], [.23, .785], [.23, .61], [.62, .61], [.62, .40], [.23, .40], [.23, .215], [.70, .215], [.70, 0]]],
  D: [.84, [[0, 0], [0, 1], [.36, 1], ...arc(.36, .5, .48, .5, 90, -90), [.36, 0]], [[.23, .215], ...arc(.355, .5, .245, .285, -90, 90), [.23, .785]]],
};
// signed distance from a point to an outline with holes: negative inside
function outline(rings) {
  const e = rings.flatMap(r => r.map((a, i) => [...a, ...r[(i + 1) % r.length]]));
  return (x, y) => { let d = 1e9, inside = false; for (const [ax, ay, bx, by] of e) { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)), px = x - ax - dx * t, py = y - ay - dy * t; d = Math.min(d, px * px + py * py); if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside; } return inside ? -Math.sqrt(d) : Math.sqrt(d); };
}
const DEEP = .155, EDGE = .034;

// breaks says where a piece can come off: { 1: { at: [x, y], reach } } for the second letter.
// The letter is cut into cells around random points; the cells near "at" are the piece, the others are the rest.
function letterMeshes(word, breaks = {}, step = .0125) {
  const out = []; let x = 0; const gap = { NA: .06, AY: -.085, ED: .10 };
  [...word].forEach((ch, i) => {
    const [w, ...rings] = GLYPHS[ch], f2 = outline(rings), f = (px, py, pz) => { const d = f2(px, py), z = Math.abs(pz) - DEEP; return -melt(-(d + z + EDGE) * .7071, -Math.max(d, z), .022); };
    const lo = [-.03, -.03, -DEEP - .03], hi = [w + .03, 1.03, DEEP + .03], make = (g, cut) => { const s = new Shape(); solid(g, lo, hi, step, (p, n) => s.corner(p, n, [0, 0, cut(p), 0], GOLD)).forEach(q => s.quad(...q)); return s.send(gl); };
    const L = { ch, x, w, centre: [w / 2, .5, 0], whole: make(f, () => -9) }, b = breaks[i];
    if (b) {
      const r = dice(b.dice || 77 + i), seeds = []; while (seeds.length < 26) { const p = [r() * w, r(), (r() - .5) * .22]; if (f2(p[0], p[1]) < -.02 && seeds.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > .115)) seeds.push(p); }
      const inside = seeds.map(q => Math.hypot(q[0] - b.at[0], q[1] - b.at[1]) < b.reach), side = p => { let a = 9, c = 9; seeds.forEach((q, k) => { const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (inside[k]) a = Math.min(a, d); else c = Math.min(c, d); }); return (Math.sqrt(a) - Math.sqrt(c)) * .55; };  // below 0 in the piece
      const rough = p => .012 * (Math.sin(p[0] * 61 + p[2] * 40) + Math.sin(p[1] * 53 - p[2] * 47)) * .5, part = k => make((px, py, pz) => { const d = f(px, py, pz); return d > .06 ? d : carve(d, -k * (side([px, py, pz]) + rough([px, py, pz])), .014); }, p => (k * side(p) - f(...p)) * 40);
      const c = seeds.filter((_, k) => inside[k]); Object.assign(L, { seeds, mask: inside.reduce((m, v, k) => m | (v ? 1 << k : 0), 0), piece: part(1), rest: part(-1), middle: mul(c.reduce(add, [0, 0, 0]), 1 / c.length) });
    }
    out.push(L); x += w + (gap[ch + word[i + 1]] ?? .125);
  });
  out.width = x - .125; return out;
}
