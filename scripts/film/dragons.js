'use strict';
// Three little dragons on a wire. The smallest one flies in, has to sneeze, and tips over.
// There is no background, so they sit right on the page.
films.dragons = async (stage, o) => {
  const SMALL = o.part === 'small', T = 16, SIZE = [.86, .84, .72], X = SMALL ? [-1.74, -.62, 1.28] : [-3.0, -1.72, 1.9], OUT = SMALL ? 3.5 : 5.9, C = X[2];
  const LAND = 3.0, TICKLE = 4.5, SNEEZE = 5.7, UP = 8.2, SHOW = 9.7, TRY = 11.1, GO = 12.4, GONE = 14.0, HIC = 14.9;
  const M = SKINS.map(s => dragonMeshes(s)), rows = new Float32Array(64 * 512), sparks = new Points(700, 4), loop = t => ((t % T) + T) % T, W = (t, n, p = 0) => Math.sin(t * TAU * n / T + p), bump = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(Math.PI * (t - a) / (b - a)), hold = (t, a, b, e = .2) => smooth(a, a + e, t) * smooth(b, b - e, t);

  // ---------------------------------------------------------------- the wire sags under everybody and trembles when somebody lands or leaves
  const ring = (d, f, k) => d <= 0 ? 0 : Math.exp(-k * d) * Math.sin(f * d), near_ = d => Math.exp(-Math.sqrt(d * d + .03) / .9), JOLTS = [[LAND, -.19, 13, 2.4], [SNEEZE + .06, -.11, 14, 2.6], [UP + .55, -.12, 13, 2.6], [GO, .15, 13, 2.2]], line = new Shape();
  const wire = (x, t) => { const c = smooth(LAND - .02, LAND + .14, t) * smooth(GO + .14, GO - .02, t); let y = -.085 * (near_(x - X[0]) + near_(x - X[1]) + .8 * c * near_(x - C)); for (const [at_, a, f, k] of JOLTS) y += a * ring(t - at_ - Math.abs(x - C) / 11, f, k) * Math.exp(-Math.abs(x - C) / 4.5); return y; };
  const rope = hose(() => .0135, () => [...hex('#EDB850'), .26], METAL, { sides: 10, rings: 260 }).send(gl), lean_ = (x, t) => Math.atan((wire(x + .12, t) - wire(x - .12, t)) / .24);

  // ---------------------------------------------------------------- the smallest one
  const far = (OUT - C) / 4, come = path([[OUT, .22, .3], [C + 2.7 * far, -.12, .45], [C + 1.7 * far, .28, .40], [C + .8 * far, .06, .30], [C + .24, .30, .10], [C, .27, 0], [C, .02, 0]]), leave = path([[C, 0, 0], [C + .10, .30, .1], [C + .6 * far, .20, .3], [C + 1.5 * far, .30, .4], [C + 2.6 * far, -.06, .4], [OUT + .3, .22, .3]]);
  const fly = t => t < LAND ? smooth(LAND + .02, LAND - .22, t) : smooth(GO - .02, GO + .16, t), seat = t => t < LAND ? mixv(come(1 - (1 - clamp((t - 1.3) / (LAND - 1.3))) ** 1.5)[0], [C, wire(C, t), 0], smooth(LAND - .10, LAND, t)) : t < GO ? [C, wire(C, t), 0] : mixv([C, wire(C, t), 0], leave(clamp((t - GO) / (GONE - GO)) ** 1.35)[0], smooth(GO, GO + .10, t));
  function smallest(t) {
    const f = fly(t), s = t - SNEEZE - .04, u = t - UP, swing = s => Math.PI * (1 - Math.exp(-2.1 * s) * Math.cos(4.7 * s)), over = s <= 0 ? 0 : u <= 0 ? swing(s) : 0, at_up = swing(UP - SNEEZE - .04), tip = u > 0 ? (u < .70 ? lerp(at_up, TAU, smooth(0, .70, u)) : TAU) + .26 * ring(u - .66, 9, 3.4) : over, hang = smooth(SNEEZE + .10, SNEEZE + .45, t) * smooth(UP + .62, UP + .22, t);
    const ah = .20 * smooth(TICKLE, TICKLE + .22, t) + .18 * smooth(TICKLE + .45, TICKLE + .65, t) + .16 * smooth(TICKLE + .82, SNEEZE - .06, t), choo = smooth(SNEEZE - .06, SNEEZE + .02, t), nod = ah * (1 - choo) - .62 * choo * Math.exp(-Math.max(t - SNEEZE, 0) * 5), breathe = bump(t, TRY - .55, TRY + .06), blow = hold(t, TRY - .05, TRY + .55, .12), proud = hold(t, TRY + .5, GO - .25), shy = hold(t, LAND + .35, TICKLE, .25), dizzy = hold(t, SNEEZE + .5, UP + 1.3, .25);
    const toB = hold(t, UP + 1.15, TRY + .75, .25), aside = hold(t, TICKLE, SNEEZE + .5, .25), shake = bump(t, UP + .75, UP + 1.3) * Math.sin((t - UP) * 21), flapping = Math.max(f, hold(t, UP - .15, UP + .75, .15)), beat = Math.sin(t * TAU * 5.4), blink = Math.max(bump(t, 3.9, 4.05), bump(t, 10.3, 10.45)), crouch = bump(t, GO - .34, GO + .06), away = smooth(GO, GO + .4, t), wag = W(t, 11);
    return {
      at: add(seat(t), [0, .035 * f * Math.sin(t * TAU * 5.4 + 2.2), 0]), size: SIZE[2], yaw: t < LAND ? lerp(-1.57, -2.42, smooth(LAND + .1, LAND - .5, t)) : lerp(-1.57, -.62, away), roll: tip + lean_(C, t) * .5 * (1 - f) + (t > GO ? TAU * smooth(GO + .45, GO + 1.05, t) : .12 * f * Math.sin(t * 5)), lean: .10 + .34 * f - .10 * breathe,
      squash: 1 + .012 * W(t, 8) + .05 * breathe - .13 * crouch - .16 * Math.max(0, ring(t - LAND, 12, 5)) + .06 * f, head: [.80 * aside - .62 * toB + .55 * shake + .30 * shy * W(t, 6), nod + .10 * f + .22 * breathe - .10 * blow + .12 * proud, .14 * shy * W(t, 5) + .10 * proud], look: dizzy ? [.30 * dizzy * Math.cos(t * 9), .30 * dizzy * Math.sin(t * 9)] : [-.35 * toB, .05 + .10 * toB], pupil: lerp(.62, .50, dizzy),
      lids: [Math.max(.10, .80 * smooth(TICKLE + .1, SNEEZE - .1, t) * (1 - smooth(SNEEZE + .12, SNEEZE + .3, t)), .85 * blink, .60 * proud, .40 * blow, .60 * smooth(GO + .3, GO + .5, t)), Math.max(.08, .55 * smooth(TICKLE + .4, SNEEZE - .1, t) * (1 - smooth(SNEEZE + .12, SNEEZE + .3, t)), .88 * blink, 1.16 * proud, 1.16 * smooth(GO + .3, GO + .5, t)), -.25 * ah * 2 * (1 - choo) - .30 * dizzy, .4 + .25 * Math.max(proud, away)], ears: [0, 1].map(i => .1 * W(t, 9, i) + .5 * f * beat * .4 - .9 * hang - .5 * ah),
      open: Math.max(.45 * smooth(.1, .5, ah) * (1 - choo), .95 * choo * smooth(SNEEZE + .30, SNEEZE + .14, t), .45 * hold(t, SNEEZE + .32, SNEEZE + 1.1, .15), .62 * blow, .55 * hold(t, GO + .1, GONE, .2), .35 * f * (t < LAND ? 1 : 0)), grin: 1.15, fold: 1 - flapping, flap: .22 + .80 * beat,
      hands: [-1, 1].map(q => mixv(mixv([.055, -.150, q * .215], [.12, -.04 + .03 * beat, q * .24], f), mixv([.03, .56, q * .16], [.05, .42 + .04 * W(t, 40), q * .30], proud), Math.max(hang, proud))), feet: [-1, 1].map(q => { const w = .055 * W(t, 13, q * 1.4) * (1 - f) * (1 - hang), a = mixv([.185 + w, -.300 + Math.abs(w) * .3, q * .105, w * 4], [-.03, -.30 + .02 * beat, q * .09, -.9], f); return mixv(a, [.205, -.045, q * .105, 1.2], hang); }),
      tail: q => mixv(mixv([-.07 - .22 * Math.sin(q * 2.2), -.07 - .42 * q, (.16 + .14 * wag) * q * q], [-.07 - .52 * q, -.07 - .16 * q + .10 * Math.sin(q * 3 - t * 9) * q, .10 * q * wag], f), [-.08 - .20 * Math.sin(q * 2.4), -.06 + .52 * q, .12 * q * wag], hang),
    };
  }
  // ---------------------------------------------------------------- the two who sit there all day
  const BLINKS = [[.9, 4.2, 8.9, 11.9], [2.1, 5.1, 9.3, 13.4]];
  function sitting(i, t) {
    const x = X[i], c = smallest(t).at, seen = hold(t, 1.7, GONE + .3, .35), jump = [SNEEZE + .05 + .06 * (1 - i), HIC][0], fright = hold(t, jump, jump + .75, .10), laugh = hold(t, SNEEZE + 1.15 + .1 * i, UP - .15, .2), cheer = hold(t, TRY + .35, TRY + 1.15, .2), show = i ? hold(t, SHOW, SHOW + .75, .14) : 0, wave_ = hold(t, GO + .35 + .1 * i, GONE + .05, .2) * (i ? 1 : 1), hic = i ? 0 : bump(t, HIC, HIC + .22), shy = i ? 0 : hold(t, HIC + .25, HIC + .95, .15), tease = i ? hold(t, HIC + .15, HIC + .95, .2) : 0, watch = i ? 0 : hold(t, SHOW - .1, SHOW + .8, .2);
    const giggle = Math.max(laugh, cheer, tease), blink = Math.max(...BLINKS[i].map(b => bump(t, b, b + .15))), toC = clamp((c[0] - x) * .20, -.2, .72) * seen * (1 - show) * (1 - watch), up = clamp((c[1] - .1) * .22, -.10, .25) * seen, friend = (i ? -1 : 1) * .55 * Math.max(watch, tease, hold(t, .3, 1.5, .3) * (i ? 0 : 1)), wag = W(t, i ? 7 : 5, i * 2);
    return {
      at: [x, wire(x, t) + .035 * hic + .018 * giggle * Math.abs(Math.sin(t * 15)) + .05 * bump(t, jump, jump + .22), 0], size: SIZE[i], yaw: -1.57, roll: lean_(x, t) * .5 + .03 * W(t, 2, i), lean: .10 + .06 * W(t, 3, i * 2) * .5 - .10 * fright + .06 * giggle, squash: 1 + .012 * W(t, 6, i) + .05 * hic + .04 * fright + .015 * giggle * Math.sin(t * 30) + .03 * bump(t, SHOW - .4, SHOW + .05) * i,
      head: [toC + friend + .60 * show, up + .12 * show - .04 + .10 * giggle, .07 * W(t, 3, i * 3) + .10 * giggle * (i ? -1 : 1)], look: [toC * .5 + friend * .5, up * .8], pupil: lerp(.62, .48, fright), lids: [Math.max(.12, .85 * blink, .60 * giggle, .72 * show, .30 * shy), Math.max(.08, .88 * blink, 1.16 * giggle, .55 * show), -.35 * shy, .4 + .25 * giggle], ears: [0, 1].map(q => .10 * W(t, 5, q + i) + .5 * fright - .5 * shy),
      open: Math.max(.60 * fright, .42 * giggle, .40 * show, .5 * hic), grin: 1.1, fold: 1 - .55 * fright - .25 * cheer, flap: .55 + .3 * Math.sin(t * 40) * cheer, hands: [-1, 1].map(q => { let h = [.055, -.150, q * .215]; if (q === (i ? 1 : -1)) h = mixv(h, [.08, .46, q * (.27 + .07 * Math.sin(t * 13))], wave_); return mixv(h, [.20, .235, q * .07], shy); }), feet: [-1, 1].map(q => { const w = .06 * W(t, i ? 9 : 11, q * 1.5 + i); return [.185 + w, -.300 + Math.abs(w) * .3, q * .105, w * 4]; }),
      tail: q => [-.07 - .22 * Math.sin(q * 2.2), -.07 - .44 * q + .05 * q * q * wag, ((i ? -.14 : .14) + .16 * wag) * q * q],
    };
  }

  // ---------------------------------------------------------------- a few small blue sparks
  const mouth = p => { const m = dragonFrame(p).skull; return { from: at(m, [.385, -.125, 0]), aim: unit([m[0], m[1], m[2]]) }; };
  const tiny = { kind: 1, wide: .012, size: [.026, .010], stretch: .04, stir: 2.2, heat: 1, drag: 2.2, life: .75 };
  const rule = t => { const s = []; const puff = (name, a, b, p, x) => { if (t >= a && t < b) s.push({ name, ...tiny, ...mouth(p(t)), ...x }); };
    puff('sneeze', SNEEZE, SNEEZE + .11, smallest, { rate: 260, speed: 2.4, spread: .36 }); puff('lick', SNEEZE, SNEEZE + .10, smallest, { rate: 110, speed: 1.5, spread: .16, kind: 0, size: [.035, .13], life: .34, heat: .85, stretch: 0 });
    puff('show', SHOW + .08, SHOW + .6, t => sitting(1, t), { rate: 26, speed: .85, spread: .22, life: .85 }); puff('try', TRY, TRY + .42, smallest, { rate: 62, speed: 1.25, spread: .24 }); puff('trail', GO + .5, GONE - .3, smallest, { rate: 12, speed: .35, spread: .5, life: .9 }); puff('hic', HIC + .03, HIC + .08, t => sitting(0, t), { rate: 110, speed: .8, spread: .3, life: .6 });
    return s; };
  return {
    about: { seconds: T, triangles: M[0].head.triangles + M[0].body.triangles }, before: t => sparks.run(loop(t), rule),
    at: t => {
      t = loop(t); const things = [], a = sitting(0, t), b = sitting(1, t); things.push(...drawDragon(M[0], rows, 0, a), ...drawDragon(M[1], rows, DRAGON_ROWS, b)); if (t > 1.25 && t < GONE + .05) things.push(...drawDragon(M[2], rows, DRAGON_ROWS * 2, smallest(t)));
      const w = OUT + 1.2; bend(rows, DRAGON_ROWS * 3, Array.from({ length: 128 }, (_, i) => { const x = lerp(-w, w, i / 127); return [x, wire(x, t), 0]; })); things.push({ mesh: rope, set: { u_mode: 1, u_row: DRAGON_ROWS * 3 } });
      return { camera: { eye: [0, 1.15, 14], to: [0, SMALL ? .09 : .02, 0], fov: SMALL ? .149 : .1625 }, space: [0, 0, 1, .2], key: { from: [-.45, .82, .60], colour: [4.3, 3.8, 3.2], at: [0, .1, 0], reach: SMALL ? 3 : 5.4, soft: .10 }, curves: rows, things, lights: [{ p: [-5.5, 2.6, -3, 1], c: [12, 19, 38, 1] }, { p: [5.5, 2.8, -2.6, 1], c: [26, 18, 9, 1] }], air: { above: [.44, .54, .84], beside: [.26, .34, .58], below: [.15, .16, .24] }, finish: { gain: 1.4, bloom: 0, edge: SMALL ? .07 : .055 }, glows: s => sparks.draw(s, { power: 1 }) };
    },
  };
};
