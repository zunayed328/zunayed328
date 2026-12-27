'use strict';
// Two little ones made for this page: Bug, who breaks things, and Patch, who mends them.
// Both are sculpted as "how far is this point from the surface" and wear real fur, hair by hair.
// They look along +x, y is up, z is their right side. Patch is one unit tall without the ears.

const INK = {
  sky: hex('#7FA9E8'), dusk: hex('#23407C'), milk: hex('#F4F3F0'), rose: hex('#EE9C93'), night: hex('#0B1226'),
  apricot: hex('#EE9444'), cream: hex('#FFE9C4'), bark: hex('#4A2A1A'), honey: hex('#E8AE3C'), blush: hex('#F07A5A'),
};
const near = (p, c) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]);
const hair = (c, long) => [...c, long];

// ---------------------------------------------------------------- shapes that both of them use
const EYEBALL = (smooth_ = 0) => orb(new Shape(), [1, 1, 1, smooth_], { mat: EYE, n: 32 }).send(gl);
const lips = () => {                                                           // an open mouth, dark inside, with a tongue and one row of teeth
  const s = sculpt((x, y, z) => egg(x, y, z, [0, -.5, 0], [.55, .5, .62 + .18 * clamp(y + .7)]), [-.7, -1.15, -.95], [.7, .15, .95], .05, p => { const t = smooth(.50, .40, Math.hypot(p[2] * .85, p[1] + 1.0)), w = smooth(-.13, -.10, p[1]) * smooth(.5, .42, Math.abs(p[2])); return [...mixv(mixv(hex('#3A0F1C'), hex('#F0787A'), t), [1, .97, .9], w), .35]; });
  return s.send(gl);
};
const smile = (w, d, r) => tube(new Shape(), [[-.012, d * .55, -w], [.002, -d * .15, -w * .7], [.006, -d * .5, -w * .3], [.006, -d * .55, 0], [.006, -d * .5, w * .3], [.002, -d * .15, w * .7], [-.012, d * .55, w]], t => r * (.35 + .65 * Math.sin(Math.PI * clamp(t * .94 + .03)) ** .5), { sides: 8, rings: 30, mat: PAINT });
const tint = (shape, c, rough) => { for (let i = 0; i < shape.u.length; i += 4) { shape.u[i] = c[0]; shape.u[i + 1] = c[1]; shape.u[i + 2] = c[2]; shape.u[i + 3] = rough; } return shape; };

// a small mallet, held at the origin, the head up along y
function malletMesh() {
  const s = new Shape(), wood = [...hex('#C98B4A'), .55], navy = [...hex('#2A4C96'), .40], gold = [...INK.honey, .30], lie = place([0, 1, 0], [1, 0, 0], [0, 0, 1], [0, .34, 0]);
  lathe(s, [[0, -.10], [.020, -.098], [.024, -.08], [.019, .05], [.017, .30], [0, .30]], wood, { sides: 20 });
  lathe(s, [[0, -.150], [.060, -.150], [.072, -.138], [.072, -.105]], gold, { m: lie, mat: METAL }); lathe(s, [[.072, -.105], [.078, -.100], [.080, 0], [.078, .100], [.072, .105]], navy, { m: lie }); lathe(s, [[.072, .105], [.072, .138], [.060, .150], [0, .150]], gold, { m: lie, mat: METAL });
  return s.send(gl);
}
// ---------------------------------------------------------------- Patch
const PE = [.168, .026, .124], PR = .100;                                      // where the eyes are, and how big
function patchMeshes(step = .0135) {
  const head = (x, y, z) => { const a = Math.abs(z); let d = egg(x, y, z, [0, 0, 0], [.262, .246, .296]); d = melt(d, egg(x, y, a, [.050, -.092, .150], [.165, .128, .152]), .09); d = melt(d, egg(x, y, z, [.205, -.088, 0], [.105, .066, .105]), .06); return carve(d, ball(x, y, a, PE, PR * .97), .018); };
  const face = p => { const [x, y, z] = p, a = Math.abs(z), e = near([x, y, a], PE), n = near(p, [.30, -.055, 0]);
    const milk = Math.max(smooth(.215, .15, Math.hypot((x - .24) * .9, (y + .115) * 1.12, z * .84)), smooth(.046, .022, a - .05 * smooth(.02, .22, y)) * smooth(.02, .10, x) * smooth(.23, .15, y));
    const patch = z > 0 && x > 0 ? smooth(.172, .150, Math.hypot((y - .050) * 1.02, z - .135)) : 0;
    let c = mixv(INK.sky, INK.milk, milk); c = mixv(c, INK.dusk, patch * (1 - .0 * milk)); c = mixv(c, INK.rose, .55 * (1 - patch) * smooth(.075, .02, Math.hypot(x - .17, y + .100, a - .215)));
    return hair(c, (.16 + .84 * smooth(PR + .008, PR + .10, e)) * (.22 + .78 * smooth(.045, .20, n)) * (1 + .35 * smooth(.16, .28, a) * smooth(.10, -.05, y))); };
  const body = (x, y, z) => melt(egg(x, y, z, [0, .015, 0], [.160, .185, .170]), egg(x, y, z, [.008, .205, 0], [.115, .130, .124]), .10);
  const chest = p => hair(mixv(INK.sky, INK.milk, smooth(-.02, .05, p[0] - .35 * Math.abs(p[2]) + .02)), .95);
  const ear = (x, y, z) => { const w = .118 * Math.pow(clamp(1 - Math.pow(clamp((y - .13) / .20, -1, 1), 2) * (y > .13 ? 1 : .42)), .55) + .004; return carve(Math.max(egg(x, y, z, [0, .145, 0], [.052, .205, .125]), -.02 - y), egg(x, y, z, [.052, .150, 0], [.046, .150, .085]), .014); };
  const earInk = p => { const inn = smooth(-.022, -.008, p[0]) * smooth(.088, .062, Math.abs(p[2])) * smooth(.31, .25, p[1]); return hair(mixv(mixv(INK.sky, INK.dusk, .55 * smooth(.22, .34, p[1])), mixv(INK.rose, INK.milk, .35), inn), lerp(.62, .5, inn)); };
  const foot = (x, y, z) => Math.max(melt(egg(x, y, z, [.045, 0, 0], [.108, .056, .072]), egg(x, y, z, [-.01, .02, 0], [.06, .06, .058]), .04), -.036 - y);
  const paw = (x, y, z) => melt(ball(x, y, z, [.02, 0, 0], .060), melt(ball(x, y, z, [.062, .016, .026], .030), ball(x, y, z, [.066, .014, -.022], .030), .012), .02);
  const wrap = (x, y, z) => { const a = Math.atan2(z, x), r = Math.hypot(x, z) - .150, h = y + .012 * Math.cos(a) + .010 * Math.sin(a * 5 + 1); return (Math.hypot(r / 1.0, h / 1.08) - .070 + .005 * Math.sin(a * 11 + h * 60)) * .8; };
  const knot = (x, y, z) => melt(ball(x, y, z, [0, 0, 0], .040), ball(x, y, z, [.004, .03, .015], .025), .02);
  const cloth = () => [...INK.honey, 1], q = f => (lo, hi, paint, mat = FUR, s = step) => sculpt(f, lo, hi, s, paint, mat).send(gl);
  return {
    head: q(head)([-.30, -.27, -.33], [.34, .28, .33], face), body: q(body)([-.19, -.20, -.20], [.19, .36, .20], chest), ear: q(ear)([-.08, -.05, -.14], [.08, .37, .14], earInk, FUR, .009),
    foot: q(foot)([-.09, -.07, -.09], [.17, .10, .09], () => hair(INK.milk, .5), FUR, .010), paw: q(paw)([-.06, -.08, -.08], [.12, .08, .08], () => hair(INK.milk, .45), FUR, .009),
    arm: hose(t => .046 + .008 * Math.sin(t * Math.PI), () => hair(INK.sky, .55), FUR).send(gl), leg: hose(t => lerp(.082, .056, smooth(0, .8, t)), t => hair(mixv(INK.sky, INK.milk, smooth(.55, .8, t)), .6), FUR).send(gl),
    tail: hose(t => (.030 + .095 * Math.sin(Math.PI * Math.pow(t, .8)) ** .9) * (t > .985 ? .3 : 1), t => hair(mixv(INK.sky, INK.milk, smooth(.60, .72, t)), 1.7 * (.5 + .5 * smooth(0, .3, t))), FUR, { sides: 24, rings: 60 }).send(gl),
    scarf: q(wrap)([-.24, -.11, -.24], [.24, .11, .24], cloth, CLOTH, .009), knot: q(knot)([-.05, -.05, -.05], [.05, .07, .06], cloth, CLOTH, .008), end: hose(t => (.050 + .016 * t) * (1 - .10 * (Math.sin(t * 40) > .3 && t > .8 ? 1 : 0)) * (t > .985 ? .6 : 1), t => [...mixv(INK.honey, INK.milk, smooth(.02, .01, Math.abs(t - .80) - .035) * .9), 1], CLOTH, { sides: 20, rings: 80, flat: .30 }).send(gl),
    mallet: malletMesh(), nose: sculpt((x, y, z) => egg(x, y - .3 * Math.abs(z) + .006, z, [0, 0, 0], [.022, .019, .030]), [-.03, -.04, -.04], [.03, .04, .04], .004, () => [...hex('#1B2747'), .22]).send(gl), smile: tint(smile(.062, .030, .0062), hex('#1B2747'), .5).send(gl), mouth: lips(), eye: EYEBALL(),
  };
}

const inside = (m, p) => { const d = sub(p, [m[12], m[13], m[14]]); return [0, 1, 2].map(c => { const v = [m[c * 4], m[c * 4 + 1], m[c * 4 + 2]]; return dot(d, v) / dot(v, v); }); };   // a place in the world, seen from inside a thing
const reach = (m, hands, p, i) => { const g = p.grab && p.grab[i]; return at(m, g ? mixv(hands, inside(m, g), g[3] ?? 1) : hands); };
const within = (a, b, most) => { const d = sub(b, a), l = len(d); return l > most ? mad(a, d, most / l) : b; };                      // arms are only so long
// a soft arm or leg between two points; the elbow goes towards "way"
function limb(rows, row, a, b, long, way, size, up = [0, 1, 0]) { const d = sub(b, a), l = len(d), out = Math.sqrt(Math.max(long * long - l * l, 0)) * .5; bend(rows, row, [a, mad(mad(a, d, .5), unit(sub(way, mul(d, dot(way, d) / (l * l || 1)))), out), b], up, size); }

// p: at, yaw, pitch, roll, size, squash, hip (height), lean, head [yaw,pitch,roll], look [side,up], lids [upper,lower,tilt], ears [left,right] 0 up .. 1 down, open, grin, hands, feet, tail(t), blow (scarf)
function drawPatch(M, rows, row, p) {
  const S = p.size ?? 1, q = p.squash ?? 1, w = 1 / Math.sqrt(q), root = mat(mat(move(...p.at), mat(spin([0, 1, 0], p.yaw || 0), mat(spin([0, 0, 1], p.pitch || 0), spin([1, 0, 0], p.roll || 0)))), place([S * w, 0, 0], [0, S * q, 0], [0, 0, S * w], [0, 0, 0]));
  const hip = mat(root, mat(move(0, p.hip ?? .265, 0), spin([0, 0, 1], -(p.lean || 0)))), [hy, hp, hr] = p.head || [0, 0, 0], neck = mat(hip, mat(move(.018 + .02 * hp, .350, 0), mat(spin([0, 1, 0], hy), mat(spin([0, 0, 1], hp + (p.lean || 0) * .8), spin([1, 0, 0], hr))))), skull_ = mat(neck, move(.035, .185, 0));
  const fur = { u_fur: [.066 * S, 132, .74, 1.5], u_comb: p.comb || [0, -.45, 0] }, short = { u_fur: [.040 * S, 140, .76, 1.2], u_comb: p.comb || [0, -.35, 0] }, out = [], held = [], put = (mesh, m, set = fur, layers = 20) => out.push({ mesh, layers, set: { u_model: m, ...set } });
  put(M.body, hip); put(M.head, skull_);
  [-1, 1].forEach((s, i) => {
    const e = (p.ears || [0, 0])[i], ear = mat(skull_, mat(move(-.035, .165, s * .150), mat(spin([1, 0, 0], s * (.42 + e * 1.05)), mat(spin([0, 0, 1], .10 + e * .75), spin([0, 1, 0], -s * (.38 - .2 * e)))))); put(M.ear, ear, short, 16);
    const [gx, gy] = p.look || [0, 0], eye = mat(skull_, mat(move(PE[0], PE[1], s * PE[2]), mat(spin([0, 1, 0], -s * .20), move(0, 0, 0, PR)))), l = p.lids || [0, 0, 0];
    out.push({ mesh: M.eye, set: { u_model: eye, u_gaze: [gx - s * .16, gy, p.pupil ?? .60, .88], u_lids: [l[0], l[1], l[2] * s, l[3] || 0], u_iris: hex('#2F6FC8'), u_tint: s > 0 ? INK.dusk : mixv(INK.sky, INK.milk, .12) } });
    const shoulder = at(hip, [.006, .215, s * .108]), hand = within(shoulder, reach(hip, p.hands ? p.hands[i] : [.075, .035, s * .205], p, i), .42 * S); held[i] = hand; limb(rows, row + i * 3, shoulder, hand, .30 * S, sub(at(hip, [-.35, -.1, s * .55]), at(hip, [0, 0, 0])), S);
    out.push({ mesh: M.arm, layers: 16, set: { u_mode: 1, u_row: row + i * 3, u_long: .3, ...short } });
    const along = unit(sub(hand, shoulder)), side_ = unit(sub(at(hip, [-.7 * s, -.2 * s, .7]), at(hip, [0, 0, 0]))), z = unit(sub(side_, mul(along, dot(side_, along)))); put(M.paw, place(along, cross(z, along), z, hand, S), short, 14);
    const f = p.feet ? p.feet[i] : [.015, .036, s * .098], ankle = at(root, [f[0], f[1], f[2]]), tilt = f[3] || 0; limb(rows, row + 6 + i * 3, at(hip, [-.005, -.075, s * .088]), ankle, .23 * S, sub(at(root, [1, .2, s * .25]), at(root, [0, 0, 0])), S, sub(at(root, [1, 0, 0]), at(root, [0, 0, 0])));
    out.push({ mesh: M.leg, layers: 16, set: { u_mode: 1, u_row: row + 6 + i * 3, u_long: .25, ...short } }); put(M.foot, mat(root, mat(move(f[0], f[1], f[2]), mat(spin([0, 1, 0], -s * .22), spin([0, 0, 1], tilt)))), short, 14);
  });
  if (p.tool && p.tool.show > .02) { const k = p.tool.hand ?? 1, h = held[k], y = unit(sub(at(hip, p.tool.dir), at(hip, [0, 0, 0]))), z = unit(cross(unit(sub(at(hip, p.tool.face || [1, 0, 0]), at(hip, [0, 0, 0]))), y)); out.push({ mesh: M.mallet, set: { u_model: place(cross(y, z), y, z, h, S * p.tool.show) } }); }
  const tail = p.tail || (t => [-.14 - .30 * Math.sin(t * 1.9), -.03 + .46 * t * t + .04 * t, 0]); bend(rows, row + 12, [0, .25, .5, .75, 1].map(t => at(hip, tail(t))), [0, 1, 0], S); out.push({ mesh: M.tail, layers: 24, set: { u_mode: 1, u_row: row + 12, u_long: .62, u_fur: [.074 * S, 120, .74, 1.8], u_comb: [0, -.35, 0] } });
  const collar = mat(hip, mat(move(.014, .318, 0), spin([0, 0, 1], -.05))); out.push({ mesh: M.scarf, set: { u_model: collar } }, { mesh: M.knot, set: { u_model: mat(collar, move(.120, -.030, -.150)) } });
  const b = p.blow || [0, -1, 0], root_ = at(collar, [.125, -.045, -.158]); bend(rows, row + 15, [0, .33, .66, 1].map(t => add(root_, mul(add(mul(b, t * .30), [0, 0, 0]), S)).map((v, i) => v + (p.wave ? p.wave(t)[i] * S : 0))), unit(sub(at(collar, [0, 0, -1]), at(collar, [0, 0, 0]))), S); out.push({ mesh: M.end, set: { u_mode: 1, u_row: row + 15, u_long: .3 } });
  out.push({ mesh: M.nose, set: { u_model: mat(skull_, move(.318, -.050, 0)) } });
  const open = p.open || 0, m = mat(skull_, mat(move(.300, -.108, 0), spin([0, 0, 1], -.12))); if (open > .04) out.push({ mesh: M.mouth, noShadow: true, set: { u_model: mat(m, place([.030, 0, 0], [0, .085 * open, 0], [0, 0, .052 + .012 * open], [.002, .006, 0])) } }); else out.push({ mesh: M.smile, noShadow: true, set: { u_model: mat(m, place([1, 0, 0], [0, p.grin ?? 1, 0], [0, 0, 1], [.010, 0, 0])) } });
  return out;
}
const PATCH_ROWS = 18;

// ---------------------------------------------------------------- Bug
const BE = [.140, .030, .130], BR = .112;
function bugMeshes(step = .0135) {
  const head = (x, y, z) => { const a = Math.abs(z); let d = egg(x, y, z, [0, 0, 0], [.250, .236, .282]); d = melt(d, egg(x, y, a, [.055, -.090, .140], [.160, .120, .145]), .09); return carve(d, ball(x, y, a, BE, BR * .97), .018); };
  const face = p => { const [x, y, z] = p, a = Math.abs(z), e = near([x, y, a], BE), mask = smooth(.235, .175, Math.hypot((x - .22) * .8, (y + .035) * .95, z * .74)); let c = mixv(INK.apricot, INK.cream, mask); c = mixv(c, INK.bark, .85 * smooth(.030, .012, Math.abs(y - .165 + .25 * a - .2 * (x - .05))) * smooth(.20, .12, a) * smooth(.12, .02, x - .06)); c = mixv(c, INK.blush, .62 * smooth(.070, .018, Math.hypot(x - .175, y + .088, a - .185)));
    return hair(c, (.16 + .84 * smooth(BR + .006, BR + .10, e)) * (.30 + .70 * smooth(.05, .19, near(p, [.25, -.07, 0])))); };
  const body = (x, y, z) => { let d = melt(egg(x, y, z, [0, -.085, 0], [.135, .125, .140]), egg(x, y, z, [-.012, -.225, 0], [.158, .160, .160]), .08); return melt(d, bone(x, y, z, [-.02, -.33, 0], [-.075, -.425, 0], .075, .018), .07); };
  const coat = p => { const y = p[1] - .25 * p[0], band = smooth(.018, .008, Math.abs(((y + .60) % .115) - .0575) - .022) * smooth(-.125, -.15, y), collar = smooth(-.115, -.085, y); let c = mixv(INK.apricot, INK.bark, band); c = mixv(c, INK.cream, Math.max(collar, smooth(.05, .10, p[0] - .3 * Math.abs(p[2])) * (1 - band) * .9)); return hair(c, lerp(.8, 1.5, collar)); };
  const mitt = (x, y, z) => melt(ball(x, y, z, [.012, 0, 0], .042), ball(x, y, z, [.030, .030, .006], .020), .02), shoe = (x, y, z) => egg(x, y, z, [.018, 0, 0], [.056, .036, .042]);
  const leaf = (long, wide) => (x, y, z) => { const t = clamp(y / long, 0, 1), w = wide * Math.pow(Math.sin(Math.PI * Math.pow(t, .62)), .75) + .002; return Math.max(Math.hypot(Math.max(Math.abs(x) - .0035, 0), Math.max(Math.abs(z + .10 * t * long) - w, 0)) - .003, -y, y - long) * .8; };
  const vein = (long, wide) => p => { const t = p[1] / long, e = Math.abs(p[2] + .10 * t * long) / wide, v = Math.max(smooth(.07, .02, Math.abs(e - .0)), smooth(.06, .01, Math.abs(((t * 3 + e * .8) % 1) - .5)) * .7, smooth(.72, .95, e)); return [...mixv(hex('#BFE0FF'), hex('#5E8FD0'), v * .8), .18]; };
  const q = f => (lo, hi, paint, mat = FUR, s = step) => sculpt(f, lo, hi, s, paint, mat).send(gl);
  return {
    head: q(head)([-.29, -.27, -.32], [.29, .27, .32], face), body: q(body)([-.20, -.48, -.20], [.19, .07, .20], coat), arm: hose(() => .030, () => hair(INK.bark, .28), FUR).send(gl), hand: q(mitt)([-.05, -.06, -.06], [.07, .07, .06], () => hair(INK.bark, .28), FUR, .007), foot: q(shoe)([-.06, -.05, -.06], [.09, .05, .06], () => hair(INK.bark, .28), FUR, .008),
    feeler: hose(t => lerp(.0125, .0080, t), () => [...INK.bark, .55], PAINT, { sides: 10 }).send(gl), tip: orb(new Shape(), [...hex('#FFC965'), 1.5], { mat: GLOW, n: 14 }).send(gl), wing: q(leaf(.56, .165))([-.02, -.02, -.25], [.02, .58, .18], vein(.56, .165), PAINT, .0075), wing2: q(leaf(.38, .120))([-.02, -.02, -.18], [.02, .40, .14], vein(.38, .120), PAINT, .0075),
    smile: tint(smile(.066, .036, .0062), INK.bark, .5).send(gl), tooth: sculpt((x, y, z) => egg(x, y, z, [0, 0, 0], [.008, .017, .012]), [-.02, -.03, -.02], [.02, .03, .02], .003, () => [1, .97, .9, .25]).send(gl), mouth: lips(), eye: EYEBALL(),
  };
}
// p: at (the middle of the head), yaw, pitch, roll, size, squash, head, look, lids, hang (how far the body swings back), flap (angle of the wings), fold, hands, feet, feel [left,right] bend of the antennae, open, grin
function drawBug(M, rows, row, p) {
  const S = p.size ?? 1, q = p.squash ?? 1, w = 1 / Math.sqrt(q), root = mat(mat(move(...p.at), mat(spin([0, 1, 0], p.yaw || 0), mat(spin([0, 0, 1], p.pitch || 0), spin([1, 0, 0], p.roll || 0)))), place([S * w, 0, 0], [0, S * q, 0], [0, 0, S * w], [0, 0, 0])), [hy, hp, hr] = p.head || [0, 0, 0];
  const head = mat(root, mat(spin([0, 1, 0], hy), mat(spin([0, 0, 1], hp), spin([1, 0, 0], hr)))), body = mat(root, mat(move(-.045, -.155, 0), spin([0, 0, 1], -(p.hang ?? .25))));
  const fur = { u_fur: [.070 * S, 128, .74, 1.6], u_comb: p.comb || [0, -.45, 0] }, thin = { u_fur: [.030 * S, 140, .78, .6] }, out = [], put = (mesh, m, set = fur, layers = 20) => out.push({ mesh, layers, set: { u_model: m, ...set } });
  put(M.head, head); put(M.body, body);
  [-1, 1].forEach((s, i) => {
    const [gx, gy] = p.look || [0, 0], l = p.lids || [0, 0, 0]; out.push({ mesh: M.eye, set: { u_model: mat(head, mat(move(BE[0], BE[1], s * BE[2]), mat(spin([0, 1, 0], -s * .22), move(0, 0, 0, BR)))), u_gaze: [gx - s * .18, gy, p.pupil ?? .60, .90], u_lids: [l[0], l[1], l[2] * s, l[3] || 0], u_iris: hex('#A8531C'), u_tint: mixv(INK.apricot, INK.cream, .35) } });
    const shoulder = at(body, [.060, -.085, s * .112]), hand = within(shoulder, reach(body, p.hands ? p.hands[i] : [.150, -.130, s * .120], p, i), .36 * S); limb(rows, row + i * 3, shoulder, hand, .23 * S, sub(at(body, [-.1, -.4, s * .5]), at(body, [0, 0, 0])), S); out.push({ mesh: M.arm, layers: 8, set: { u_mode: 1, u_row: row + i * 3, u_long: .22, ...thin } });
    const along = unit(sub(hand, shoulder)), side_ = unit(sub(at(body, [-.7 * s, -.2 * s, .7]), at(body, [0, 0, 0]))), z = unit(sub(side_, mul(along, dot(side_, along)))); put(M.hand, place(along, cross(z, along), z, hand, S), thin, 8);
    const f = p.feet ? p.feet[i] : [.050, -.440, s * .085], ankle = at(body, f); limb(rows, row + 6 + i * 3, at(body, [.02, -.315, s * .080]), ankle, .15 * S, sub(at(body, [1, 0, 0]), at(body, [0, 0, 0])), S, [1, 0, 0]); out.push({ mesh: M.arm, layers: 8, set: { u_mode: 1, u_row: row + 6 + i * 3, u_long: .15, ...thin } }); put(M.foot, mat(body, mat(move(...f), spin([0, 0, 1], -.35))), thin, 8);
    const e = (p.feel || [0, 0])[i], line = [[.050, .205, s * .075], [.075 - .03 * e, .335 - .02 * e, s * .115], [.050 - .13 * e, .425 - .09 * e, s * .170], [.120 - .30 * e, .470 - .20 * e, s * .215]]; bend(rows, row + 12 + i * 3, line.map(v => at(head, v)), [1, 0, 0], S); out.push({ mesh: M.feeler, set: { u_mode: 1, u_row: row + 12 + i * 3 } }, { mesh: M.tip, set: { u_model: mat(head, move(...line[3], .034)), u_say: p.glow ?? 1 } });
    const fl = (p.flap || 0), fold = p.fold || 0; [[M.wing, .42, 1.02, 0], [M.wing2, 1.12, .55, .14]].forEach(([m, open, reach, late]) => out.push({ mesh: m, noShadow: true, set: { u_model: mat(body, mat(move(-.105, -.055 - late * .35, s * .045), mat(spin([0, 1, 0], s * (.25 + fl * .85 * (1 - fold)) + (s > 0 ? 0 : 0)), mat(spin([1, 0, 0], s * lerp(open + .35, open * .3 + 2.35, fold)), spin([0, 0, 1], .28))))), u_see: .50, u_thin: .8 } }));
  });
  const open = p.open || 0, m = mat(head, mat(move(.243, -.088, 0), spin([0, 0, 1], -.22))); if (open > .04) out.push({ mesh: M.mouth, noShadow: true, set: { u_model: mat(m, place([.030, 0, 0], [0, .095 * open, 0], [0, 0, .060 + .014 * open], [.004, .010, 0])) } }); else out.push({ mesh: M.smile, noShadow: true, set: { u_model: mat(m, place([1, 0, 0], [0, p.grin ?? 1, 0], [0, 0, 1], [.012, 0, 0])) } }, { mesh: M.tooth, noShadow: true, set: { u_model: mat(m, move(.012, -.022 * (p.grin ?? 1), .026)) } });
  return out;
}
