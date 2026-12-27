'use strict';
// Puts a scene on film: shadows, the solid things, the glowing things, then the finishing touches.
// Every frame is a pile of pictures. Each one has a slightly different moment, point on the lens,
// place of the lamp and direction of the sky, so blur, soft shadows and soft shade come for free.
const halton = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = i / b | 0; } return r; };

function makeStage(canvas, w, h, clear = false) {                              // clear: a film without a background
  canvas.width = canvas.height = 8;
  gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' });
  ['EXT_color_buffer_float', 'OES_texture_float_linear', 'EXT_float_blend'].forEach(e => { if (!gl.getExtension(e)) throw new Error(e); });
  gl.enable(gl.DEPTH_TEST);
  const P = { solid: program(SOLID_VS, SOLID_FS), shadow: program(SOLID_VS, SHADOW_FS), space: program(FILL_VS, SPACE_FS), copy: program(FILL_VS, COPY_FS), down: program(FILL_VS, DOWN_FS), up: program(FILL_VS, UP_FS), finish: program(FILL_VS, FINISH_FS) };
  const hdr = target(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, true), sum = target(w, h, gl.RGBA32F, gl.RGBA, gl.FLOAT), space = target(w, h), out = target(w, h, gl.RGB10_A2, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV);
  const seen = depthOnly(0, false, w, h), shadow = depthOnly(2048), open = depthOnly(1536), noise = cloudy(), glow = []; for (let i = 1; i < 7; i++) glow.push(target(Math.max(2, w >> i), Math.max(2, h >> i)));
  const ROWS = 64, curve = texture(128, ROWS, gl.RGBA32F, gl.RGBA, gl.FLOAT, null, gl.NEAREST);
  let painted = '';
  const sky = place_ => { const k = place_.join(); if (k === painted) return; painted = k; into(space); P.space.set({ u_size: [w, h], u_place: place_ }); fill(); };
  const PLAIN = { u_mode: 0, u_row: 0, u_layer: 0, u_long: 1, u_fur: [0, 1, 1, 0], u_comb: [0, 0, 0], u_tint: [1, 1, 1], u_glow: [0, 0, 0, 0], u_seam: [0, 0, 0, 0], u_say: 1, u_see: 1, u_thin: 0 };

  // scene(time) describes one instant: camera, lights, solid things and glowing things
  function shoot(scene, t, { samples = 8, shutter = 1 / 48 } = {}) {
    into(sum); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); let s; const hop = Math.max(1, [5, 7, 3, 11, 13, 1].find(q => samples % q) || 1);
    for (let i = 0; i < samples; i++) {
      const H = b => halton(i + 1, b), jx = (H(2) - .5) * 2 / w, jy = (H(3) - .5) * 2 / h, ja = H(5) * TAU, jr = Math.sqrt(H(7)), now = t + (i + .5) / samples * shutter;
      s = scene(now); if (!clear) sky(s.space);
      gl.bindTexture(gl.TEXTURE_2D, curve); if (s.curves) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, s.curves.length / 512, gl.RGBA, gl.FLOAT, s.curves);
      const c = s.camera, pr = lens(c.fov, w / h, c.near || .1, c.far || 80), ahead = unit(sub(c.to, c.eye)), side = unit(cross(ahead, c.up || [0, 1, 0])), over = cross(side, ahead), la = H(11) * TAU, lr = Math.sqrt(H(13)) * (c.blur || 0), sharp = c.sharp || len(sub(c.to, c.eye));
      const eye = add(c.eye, add(mul(side, Math.cos(la) * lr), mul(over, Math.sin(la) * lr))); pr[8] += jx; pr[9] += jy; const view = look(eye, mad(c.eye, ahead, sharp), c.up), vp = mat(pr, view);
      const k = s.key, d = unit(k.from), a = unit(cross(d, [0, 1, .01])), b = cross(a, d), soft = k.soft ?? .05, dir = unit(add(d, add(mul(a, Math.cos(ja) * jr * soft), mul(b, Math.sin(ja) * jr * soft))));
      const q = i * hop % samples, high = (q + .5) / samples, ring = Math.sqrt(1 - high * high), turn_ = q * 2.399963 + .7, from = [ring * Math.cos(turn_), high, ring * Math.sin(turn_)];
      const lit = v => mat(box(k.reach, .1, k.reach * 4), look(mad(k.at, v, k.reach * 2), k.at, [0, 1, .01])), lvp = lit(dir), svp = lit(from), air = s.air || {};
      const lights = [{ p: [...dir, 0], c: [...k.colour, 0] }, ...s.lights].slice(0, 8), lp = lights.flatMap(l => l.p), lc = lights.flatMap(l => l.c);
      const draw = (prog, base, shade, thin = false) => { for (const g of s.things) { if (!g || shade && g.noShadow || !shade && !!g.set.u_thin !== thin) continue; const n = shade || !g.layers ? 1 : g.layers;
        prog.set({ ...PLAIN, ...base, ...g.set }); gl.bindVertexArray(g.mesh.vao); if (n > 1) gl.enable(gl.CULL_FACE);
        for (let l = 0; l < n; l++) { if (n > 1) prog.set({ u_layer: l / (n - 1) }); gl.drawElements(gl.TRIANGLES, g.mesh.count, gl.UNSIGNED_INT, 0); } gl.disable(gl.CULL_FACE); } };
      into(shadow); gl.clear(gl.DEPTH_BUFFER_BIT); draw(P.shadow, { u_vp: lvp, u_curve: curve }, true);
      into(open); gl.clear(gl.DEPTH_BUFFER_BIT); draw(P.shadow, { u_vp: svp, u_curve: curve }, true);
      into(hdr); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (!clear) { P.copy.set({ u_a: space.color, u_k: 1 }); fill(); }
      const look_ = { u_vp: vp, u_curve: curve, u_eye: eye, u_lp: lp, u_lc: lc, u_ln: lights.length, u_lvp: lvp, u_svp: svp, u_shadow: shadow.depth, u_open: open.depth, u_from: from, u_above: air.above || [.10, .16, .36], u_beside: air.beside || [.05, .08, .20], u_below: air.below || [.02, .03, .07], u_noise: noise, u_time: t, u_dice: H(17) }; draw(P.solid, look_);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); draw(P.solid, look_, false, true); gl.depthMask(true); gl.disable(gl.BLEND);      // what can be seen through comes last
      if (s.glows) s.glows({ clear, vp, view, noise, hdr, seen, w, h, t, now, i, n: samples, eye, near: c.near || .1, far: c.far || 80 });
      into(sum); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); P.copy.set({ u_a: hdr.color, u_k: 1 / samples }); fill(); gl.disable(gl.BLEND);
    }
    let from = sum; for (const g of glow) { into(g); P.down.set({ u_a: from.color, u_px: [1 / from.w, 1 / from.h] }); fill(); from = g; }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = glow.length - 1; i > 0; i--) { into(glow[i - 1]); P.up.set({ u_a: glow[i].color, u_px: [1 / glow[i].w, 1 / glow[i].h], u_k: .85 }); fill(); }
    gl.disable(gl.BLEND);
    const f = s.finish || {}, parts = clear ? [2, 1] : [0], px = new Uint32Array(w * h * parts.length);      // from the bottom up: first how solid, then the colours
    parts.forEach((part, i) => { into(out); P.finish.set({ u_a: sum.color, u_b: glow[0].color, u_gain: f.gain ?? 1.5, u_bloom: f.bloom ?? .05, u_edge: f.edge ?? .9, u_part: part }); fill(); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, px, i * w * h); });
    const e = gl.getError(); if (e) throw new Error('GL error ' + e); return px;
  }
  return { shoot, P, noise };
}
