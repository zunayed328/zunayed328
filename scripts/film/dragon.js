'use strict';
// A little dragon: round, curious, and not yet good at breathing fire.
// It looks along +x, y is up, z is its right side. The origin is the place it sits on.

const DE = [.156, .046, .130], DR = .102;                                      // where the eyes are, and how big
const SKINS = [                                                                // skin, back, belly
  ['#6E9FE6', '#2F56A6', '#FFEBCB'], ['#4C78C8', '#223F86', '#E6EEFB'], ['#8FBCF4', '#4F86D8', '#FFF1D6'],
].map(s => s.map(c => hex(c)));

// how far is a point from a flat drawing with straight edges
const drawing = pts => (x, y) => { let d = 1e9, within_ = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [ax, ay] = pts[i], [bx, by] = pts[j], ex = bx - ax, ey = by - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)); d = Math.min(d, Math.hypot(x - ax - ex * t, y - ay - ey * t)); if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) within_ = !within_; } return within_ ? -d : d; };
const curve2 = (a, b, c, n = 9) => Array.from({ length: n }, (_, i) => { const t = i / n; return [0, 1].map(k => (1 - t) * (1 - t) * a[k] + 2 * t * (1 - t) * b[k] + t * t * c[k]); });

function dragonMeshes([skin, back, belly], step = .0125) {
  const gold = [...hex('#E8AE3C'), .34], CREST = [[.085, .222], [-.030, .250], [-.140, .222], [-.225, .150]], SPINES = [[-.105, .285], [-.150, .180], [-.172, .060], [-.165, -.055]];
  const spike = (x, y, z, [cx, cy], dx, dy, r) => bone(x, y, z, [cx, cy, 0], [cx + dx, cy + dy, 0], r, .007);
  const crest = (x, y, z) => Math.min(...CREST.map(([cx, cy], i) => spike(x, y, z, [cx, cy - .012], -.040 - .012 * i, .058 - .010 * i, .034 - .003 * i)));
  const head = (x, y, z) => { const a = Math.abs(z); let d = egg(x, y, z, [0, 0, 0], [.258, .240, .282]); d = melt(d, egg(x, y, a, [.050, -.088, .142], [.155, .118, .145]), .09); d = melt(d, egg(x, y, z, [.198, -.082, 0], [.145, .094, .136]), .07); d = melt(d, ball(x, y, a, [.306, -.034, .052], .032), .03);
    d = carve(d, ball(x, y, a, [.342, -.026, .058], .014), .008); d = carve(d, ball(x, y, a, DE, DR * .97), .018); return melt(d, crest(x, y, z), .014); };
  const face = p => { const [x, y, z] = p, a = Math.abs(z); let c = mixv(skin, back, .80 * smooth(-.02, .22, y - .55 * x) * smooth(.30, .05, a - .3 * y)); c = mixv(c, belly, smooth(-.105, -.150, y + .10 * a) * smooth(-.04, .06, x)); for (const [sx, sz, r] of [[.02, .075, .022], [-.05, .13, .028], [.045, .02, .016]]) c = mixv(c, skin, .8 * smooth(r, r * .6, Math.hypot(x - sx, a - sz)) * smooth(.12, .18, y)); c = mixv(c, hex('#F39A86'), .50 * smooth(.070, .02, Math.hypot(x - .175, y + .092, a - .200))); return mixv([...c, .54], gold, smooth(.012, .0, crest(...p) - .004)); };
  const spines = (x, y, z) => Math.min(...SPINES.map((s, i) => spike(x, y, z, s, -.062, .020 - .012 * i, .034 - .003 * i)));
  const body = (x, y, z) => melt(melt(egg(x, y, z, [0, 0, 0], [.162, .186, .172]), egg(x, y, z, [.010, .185, 0], [.112, .130, .120]), .10), spines(x, y, z), .014);
  const coat = p => { const [x, y, z] = p, b = smooth(-.015, .035, x - .55 * Math.abs(z) + .04), line = smooth(.006, .002, Math.abs(((y + .60) % .062) - .031)); let c = mixv(skin, back, .85 * smooth(.02, -.11, x)); c = mixv(c, mixv(belly, mixv(belly, gold, .55), line * .7), b); return mixv([...c, .54], gold, smooth(.012, 0, spines(...p) - .004)); };
  const horn = (x, y, z) => { let d = 9; const L = [[0, 0, 0], [-.030, .070, .010], [-.080, .125, .014], [-.145, .155, .010]]; for (let i = 0; i < 3; i++) d = Math.min(d, bone(x, y, z, L[i], L[i + 1], [.040, .031, .020][i], [.031, .020, .006][i])); return d + .0016 * Math.sin(p_(x, y) * 150); }, p_ = (x, y) => Math.hypot(x, y);
  const ear = (() => { const o = [[0, -.045], ...curve2([0, .05], [.08, .115], [.185, .085]), ...curve2([.185, .085], [.120, .045], [.150, -.010], 5), ...curve2([.150, -.010], [.095, -.010], [.090, -.070], 5), ...curve2([.090, -.070], [.05, -.045], [0, -.045], 5)], f = drawing(o); return (x, y, z) => Math.hypot(Math.max(Math.abs(x + 1.6 * z * z) - .005, 0), Math.max(f(z, y), 0)) - .009; })();
  // the wing: an arm, three fingers and a sail between them
  const W = [.165, .215], F = [[.530, .165], [.425, -.080], [.235, -.180]], sail = drawing([...curve2([0, .045], [.06, .16], W), ...curve2(W, [.38, .285], F[0]), ...curve2(F[0], [.40, .06], F[1]), ...curve2(F[1], [.29, -.045], F[2]), ...curve2(F[2], [.13, -.075], [.0, -.13])]);
  const bones = (x, y, z) => { const L = [[[0, 0], W, .024, .018], [W, F[0], .016, .005], [W, F[1], .013, .005], [W, F[2], .012, .005]]; return Math.min(...L.map(([a, b, r, q]) => bone(x, y, z, [0, a[1], a[0]], [0, b[1], b[0]], r, q)), bone(x, y, z, [0, W[1], W[0]], [.03, W[1] + .055, W[0] - .01], .015, .004)); };
  const wing = (x, y, z) => { const u = x + .55 * z * z; return Math.min(Math.hypot(Math.max(Math.abs(u) - .003, 0), Math.max(sail(z, y), 0)) - .006, bones(u, y, z)); };
  const sailInk = p => { const u = p[0] + .55 * p[2] * p[2], k = smooth(.007, .002, bones(u, p[1], p[2])), out = Math.hypot(p[1] - .05, p[2]) / .5; return mixv([...mixv(hex('#FFDF9C'), hex('#E8A93A'), clamp(out)), .55], [...mixv(skin, back, .35), .54], k); };
  const toes = [-.036, 0, .036], foot = (x, y, z) => { let d = egg(x, y, z, [.030, 0, 0], [.082, .044, .062]); for (const t of toes) d = melt(d, ball(x, y, z, [.094, -.006, t], .023), .016); for (const t of toes) d = Math.min(d, bone(x, y, z, [.108, -.010, t], [.134, -.018, t * 1.1], .011, .003)); return d; };
  const hand = (x, y, z) => { let d = ball(x, y, z, [.018, 0, 0], .043); for (const [a, b] of [[.028, .012], [0, .026], [-.028, .012]]) d = melt(d, ball(x, y, z, [.052, b, a], .019), .014); return d; };
  const tip = (x, y, z) => { const t = clamp(x / .19), w = .088 * Math.pow(Math.sin(Math.PI * Math.pow(t, .72)), .9) * (1 - .25 * t) + .003; return Math.max(egg(x, y, z, [.095, 0, 0], [.11, .024, .20]), (Math.abs(z) - w) * .75); };
  const q = f => (lo, hi, paint, s = step) => sculpt(f, lo, hi, s, paint, PAINT).send(gl), tail = table([[0, .100], [.15, .088], [.5, .052], [.85, .026], [1, .018]]), S_ = [...skin, .54];
  return {
    skin, head: q(head)([-.32, -.26, -.31], [.37, .36, .31], face), body: q(body)([-.27, -.21, -.20], [.19, .36, .20], coat), horn: q(horn)([-.18, -.06, -.06], [.06, .19, .07], () => gold, .0085), ear: q(ear)([-.10, -.10, -.03], [.03, .13, .21], p => mixv([...mixv(skin, hex('#FFC9A8'), .55), .5], S_, smooth(.10, .16, p[2]) * .7 + .3 * smooth(.02, .0, p[2])), .0085),
    wing: q(wing)([-.20, -.23, -.05], [.06, .33, .57], sailInk, .0095), foot: q(foot)([-.08, -.06, -.08], [.15, .06, .08], p => mixv(S_, gold, smooth(.108, .116, p[0])), .0085), hand: q(hand)([-.04, -.06, -.06], [.09, .06, .06], () => S_, .0085), tip: q(tip)([-.03, -.04, -.12], [.23, .04, .12], () => gold, .0085),
    arm: hose(t => lerp(.046, .036, t), () => S_).send(gl), leg: hose(t => lerp(.086, .046, smooth(0, .75, t)), () => S_).send(gl), tail: hose(tail, (t, a) => { const under_ = smooth(.3, .8, -Math.cos(a)); return [...mixv(mixv(skin, back, .5 * smooth(-.2, .8, Math.cos(a))), belly, under_), .54]; }, PAINT, { sides: 22, rings: 60 }).send(gl),
    smile: tint(smile(.068, .032, .0064), hex('#16264C'), .5).send(gl), mouth: lips(), eye: EYEBALL(1),
  };
}

// where the head is, for looking and for breathing fire
function dragonFrame(p) {
  const S = p.size ?? 1, q = p.squash ?? 1, w = 1 / Math.sqrt(q), root = mat(mat(move(...p.at), mat(spin([0, 1, 0], p.yaw || 0), mat(spin([0, 0, 1], p.pitch || 0), spin([1, 0, 0], p.roll || 0)))), place([S * w, 0, 0], [0, S * q, 0], [0, 0, S * w], [0, 0, 0]));
  const hip = mat(root, mat(move(0, p.hip ?? .172, 0), spin([0, 0, 1], -(p.lean || 0)))), [hy, hp, hr] = p.head || [0, 0, 0], neck = mat(hip, mat(move(.012, .275, 0), mat(spin([0, 1, 0], hy), mat(spin([0, 0, 1], hp + (p.lean || 0) * .8), spin([1, 0, 0], hr))))); return { S, root, hip, skull: mat(neck, move(.030, .175, 0)) };
}
// p: at, yaw, pitch, roll, size, squash, hip (height), lean, head [yaw,pitch,roll], look [side,up], lids [upper,lower,tilt,arch], ears, open, grin, flap (angle of the wings), fold (0 spread .. 1 closed), hands, feet, tail(t)
const DRAGON_ROWS = 15;
function drawDragon(M, rows, row, p) {
  const { S, root, hip, skull } = dragonFrame(p), out = [], put = (mesh, m, set = {}) => out.push({ mesh, set: { u_model: m, ...set } }), flip = s => place([1, 0, 0], [0, 1, 0], [0, 0, s], [0, 0, 0]), way = v => sub(at(hip, v), at(hip, [0, 0, 0]));
  put(M.body, hip); put(M.head, skull);
  [-1, 1].forEach((s, i) => {
    const e = (p.ears || [0, 0])[i], [gx, gy] = p.look || [0, 0], l = p.lids || [0, 0, 0], f = Array.isArray(p.flap) ? p.flap[i] : p.flap || 0, fold = p.fold ?? 1;
    put(M.horn, mat(skull, mat(move(-.085, .180, s * .125), mat(spin([1, 0, 0], s * .30), flip(s))))); put(M.ear, mat(skull, mat(move(-.045, .010, s * .255), mat(flip(s), mat(spin([1, 0, 0], .35 - e * .9), spin([0, 1, 0], .45))))));
    out.push({ mesh: M.eye, set: { u_model: mat(skull, mat(move(DE[0], DE[1], s * DE[2]), mat(spin([0, 1, 0], -s * .22), move(0, 0, 0, DR)))), u_gaze: [gx - s * .17, gy, p.pupil ?? .62, .90], u_lids: [l[0], l[1], l[2] * s, l[3] || 0], u_iris: hex('#C98420'), u_tint: M.skin } });
    put(M.wing, mat(hip, mat(move(-.095, .165, s * .055), mat(flip(s), mat(spin([0, 1, 0], lerp(.35, 1.15, fold)), mat(spin([1, 0, 0], lerp(-f, .55, fold)), move(0, 0, 0, lerp(1, .82, fold))))))));
    const shoulder = at(hip, [.020, .180, s * .100]), hand = within(shoulder, reach(hip, p.hands ? p.hands[i] : [.055, -.150, s * .215], p, i), .36 * S); limb(rows, row + i * 3, shoulder, hand, .31 * S, way([-.5, .1, s * .6]), S); out.push({ mesh: M.arm, set: { u_mode: 1, u_row: row + i * 3 } });
    const along = unit(sub(hand, shoulder)), side_ = unit(way([-.7 * s, -.2 * s, .7])), z = unit(sub(side_, mul(along, dot(side_, along)))); put(M.hand, place(along, cross(z, along), z, hand, S));
    const g = p.feet ? p.feet[i] : [.185, -.300, s * .105], ankle = at(hip, g); limb(rows, row + 6 + i * 3, at(hip, [.015, -.085, s * .095]), ankle, .33 * S, way([1, .35, s * .15]), S, way([1, 0, 0])); out.push({ mesh: M.leg, set: { u_mode: 1, u_row: row + 6 + i * 3 } }); put(M.foot, mat(hip, mat(move(g[0], g[1], g[2]), mat(spin([0, 1, 0], -s * .25), spin([0, 0, 1], g[3] || 0)))));
  });
  const tail = p.tail || (t => [-.12 - .20 * Math.sin(t * 2.2), -.09 - .42 * t, .10 * t]), T = [0, .2, .4, .6, .8, 1].map(t => at(hip, tail(t))); bend(rows, row + 12, T, way([-1, .6, 0]), S); out.push({ mesh: M.tail, set: { u_mode: 1, u_row: row + 12 } });
  { const o = (row + 12) * 512 + 508, end = [...rows.slice(o, o + 3)], d = unit([...rows.slice(o + 512, o + 515)]), n = unit([...rows.slice(o + 1024, o + 1027)]); put(M.tip, place(d, n, cross(d, n), mad(end, d, -.012 * S), S)); }
  const open = p.open || 0, m = mat(skull, mat(move(.318, -.105, 0), spin([0, 0, 1], -.20))); if (open > .04) out.push({ mesh: M.mouth, noShadow: true, set: { u_model: mat(m, place([.036, 0, 0], [0, .112 * open, 0], [0, 0, .062 + .016 * open], [.002, .010, 0])) } }); else out.push({ mesh: M.smile, noShadow: true, set: { u_model: mat(m, place([1, 0, 0], [0, p.grin ?? 1, 0], [0, 0, 1], [.012, 0, 0])) } });
  return out;
}
