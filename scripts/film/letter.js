'use strict';
// A little dragon brings a letter, holds it out, and a few blue sparks slip out when it gets excited.
films.letter = async stage => {
  const T = 6, M = dragonMeshes(SKINS[0]), rows = new Float32Array(64 * 512), sparks = new Points(300, 6), loop = t => ((t % T) + T) % T, W = (t, n, p = 0) => Math.sin(t * TAU * n / T + p), bump = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(Math.PI * (t - a) / (b - a)), hold = (t, a, b, e = .2) => smooth(a, a + e, t) * smooth(b, b - e, t), PUFF = 3.55;
  const paper = [...hex('#FFF6E2'), .6], fold = [...hex('#D3BC8E'), .6], envelope = new Shape(); block(envelope, [.030, .300, .440], .013, paper); for (const s of [-1, 1]) { tube(envelope, [[.017, .138, s * .208], [.019, .06, s * .11], [.019, -.012, 0]], () => .0052, { sides: 8, rings: 12, mat: PAINT, paint: fold }); tube(envelope, [[.016, -.138, s * .208], [.017, -.06, s * .10], [.017, .000, s * .03]], () => .0036, { sides: 8, rings: 12, mat: PAINT, paint: fold }); }
  lathe(envelope, [[.045, 0], [.043, .008], [.030, .015], [0, .016]], [...hex('#E2A63A'), .34], { m: mat(move(.016, -.012, 0), spin([0, 0, 1], -Math.PI / 2)), sides: 32 }); const letter = envelope.send(gl);
  function dragon(t) {
    const give = hold(t, .9, 3.2, .45), puff = hold(t, PUFF - .02, PUFF + .28, .08), before = bump(t, PUFF - .55, PUFF + .02), glad = hold(t, PUFF + .45, 5.4, .16), beat = Math.sin(t * TAU * 33 / T), blink = Math.max(bump(t, .55, .70), bump(t, 2.55, 2.70)), reach_ = lerp(.24, .335, give);
    return { at: [0, -.40 + .055 * W(t, 2) + .022 * Math.sin(t * TAU * 33 / T + 2.2) + .03 * bump(t, PUFF, PUFF + .3), 0], yaw: -1.80 + .07 * W(t, 1), roll: .05 * W(t, 2, 1), lean: .16 + .16 * give + .03 * W(t, 2, 2), squash: 1.02 + .05 * before - .05 * puff + .02 * glad * Math.sin(t * 26), head: [.10 * W(t, 1, 1) + .62 * hold(t, PUFF - .5, PUFF + .5, .25), -.10 - .10 * give + .20 * before - .12 * puff + .10 * glad, .13 * hold(t, 1.5, 3.1, .3) * W(t, 3) + .10 * glad], look: [0, .05], lids: [Math.max(.10, .85 * blink, .60 * glad, .45 * puff), Math.max(.08, .88 * blink, 1.16 * glad), 0, .4 + .25 * glad], ears: [0, 1].map(i => .14 * W(t, 6, i) + .1 * beat), open: Math.max(.42 * hold(t, 1.0, 2.2, .2), .60 * puff, .5 * glad), grin: 1.2, fold: 0, flap: .26 + .72 * beat,
      hands: [-1, 1].map(q => [reach_, .060 + .05 * give, q * .195]), feet: [-1, 1].map(q => [.13 + .03 * W(t, 3, q), -.285 + .015 * beat, q * .11, .10]), tail: q => [-.07 - .34 * Math.sin(q * 1.9), -.07 - .36 * q + .30 * q * q, (.10 + .16 * W(t, 2, -q * 1.2)) * q], give, reach_ };
  }
  const rule = t => { if (t < PUFF || t > PUFF + .16) return []; const m = dragonFrame(dragon(t)).skull; return [{ name: 'puff', kind: 1, from: at(m, [.385, -.125, 0]), aim: unit([m[0], m[1] + .25, m[2]]), rate: 110, speed: 1.5, spread: .26, wide: .010, size: [.024, .009], stretch: .04, stir: 2, drag: 1.9, life: 1.0, heat: 1 }]; };
  return {
    about: { seconds: T }, before: t => sparks.run(loop(t), rule),
    at: t => {
      t = loop(t); const p = dragon(t), hip = dragonFrame(p).hip, things = drawDragon(M, rows, 0, p); things.push({ mesh: letter, set: { u_model: mat(hip, mat(move(p.reach_ + .035, .075 + .05 * p.give, 0), mat(spin([0, 0, 1], .10 + p.lean * .5), spin([1, 0, 0], .06 * W(t, 2))))) } });
      return { camera: { eye: [0, .75, 12], to: [0, 0, 0], fov: .1218 }, space: [0, 0, 1, .2], key: { from: [-.45, .82, .60], colour: [4.3, 3.8, 3.2], at: [0, .05, 0], reach: 1.7, soft: .10 }, curves: rows, things, lights: [{ p: [-3.5, 2.2, -2.4, 1], c: [8, 13, 26, 1] }, { p: [3.5, 2.4, -2.2, 1], c: [18, 12, 6, 1] }], air: { above: [.44, .54, .84], beside: [.26, .34, .58], below: [.15, .16, .24] }, finish: { gain: 1.4, bloom: 0, edge: 0 }, glows: s => sparks.draw(s, { power: 1 }) };
    },
  };
};
