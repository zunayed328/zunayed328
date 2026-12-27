'use strict';
// A small 3D engine on WebGL2: maths, shapes, and a camera that adds up many slightly
// different pictures per frame (that gives soft edges, soft shadows and motion blur at once).

const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const mad = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]);
const unit = a => mul(a, 1 / (len(a) || 1));
const mixv = (a, b, t) => a.map((x, i) => lerp(x, b[i], t));
const turn = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a); return add(add(mul(v, c), mul(cross(k, v), s)), mul(k, dot(k, v) * (1 - c))); };
const dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// a smooth curve through [time, value] pairs that never swings past them; values are numbers or lists
function key(t, ks) {
  const n = ks.length, list = Array.isArray(ks[0][1]);
  if (t <= ks[0][0]) return ks[0][1];
  if (t >= ks[n - 1][0]) return ks[n - 1][1];
  let i = 0; while (t > ks[i + 1][0]) i++;
  const h = ks[i + 1][0] - ks[i][0], u = (t - ks[i][0]) / h;
  const one = c => {
    const v = j => list ? ks[j][1][c] : ks[j][1], d = j => (v(j + 1) - v(j)) / (ks[j + 1][0] - ks[j][0]);
    const m = j => { if (j <= 0 || j >= n - 1) return 0; const a = d(j - 1), b = d(j); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
    const a = v(i), b = v(i + 1), p = m(i) * h, q = m(i + 1) * h, w = u * u, x = w * u;
    return (2 * x - 3 * w + 1) * a + (x - 2 * w + u) * p + (3 * w - 2 * x) * b + (x - w) * q;
  };
  return list ? ks[i][1].map((_, c) => one(c)) : one(0);
}

// 4x4 matrices, column by column
const place = (x, y, z, p, k = 1) => [x[0] * k, x[1] * k, x[2] * k, 0, y[0] * k, y[1] * k, y[2] * k, 0, z[0] * k, z[1] * k, z[2] * k, 0, p[0], p[1], p[2], 1];
const mat = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const at = (m, p) => [0, 1, 2].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
const spin = (axis, a, p = [0, 0, 0]) => { const x = turn([1, 0, 0], axis, a), y = turn([0, 1, 0], axis, a), z = turn([0, 0, 1], axis, a); return place(x, y, z, sub(p, [0, 1, 2].map(r => x[r] * p[0] + y[r] * p[1] + z[r] * p[2]))); };
function look(eye, target, up = [0, 1, 0]) {
  const z = unit(sub(eye, target)), x = unit(cross(up, z)), y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
}
const lens = (fov, aspect, n, f) => { const s = 1 / Math.tan(fov / 2); return [s / aspect, 0, 0, 0, 0, s, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; };
const box = (r, n, f) => [1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, 2 / (n - f), 0, 0, 0, (n + f) / (n - f), 1];

// ---------------------------------------------------------------- shapes

class Shape {                                  // a list of corners and triangles, sent to the card once
  constructor() { this.p = []; this.n = []; this.u = []; this.m = []; this.i = []; }
  corner(p, n, u, mat, ao = 1) { this.p.push(p[0], p[1], p[2], p[3] ?? 1); this.n.push(...n); this.u.push(u[0] || 0, u[1] || 0, u[2] || 0, u[3] || 0); this.m.push(mat, ao); return this.m.length / 2 - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  get triangles() { return this.i.length / 3; }
  send(gl) {
    const { p, n, i } = this;
    for (let k = 0; k < i.length; k += 3) { const [a, b, c] = [i[k] * 4, i[k + 1] * 4, i[k + 2] * 4], e = cross([p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]), m = [0, 1, 2].map(j => n[a / 4 * 3 + j] + n[b / 4 * 3 + j] + n[c / 4 * 3 + j]); if (dot(e, m) < 0) { i[k + 1] = c / 4; i[k + 2] = b / 4; } }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    [[this.p, 4], [this.n, 3], [this.u, 4], [this.m, 2]].forEach(([a, k], i) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, 0, 0);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(this.i), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: this.i.length, corners: this.m.length / 2, triangles: this.triangles };
  }
}

// a smooth path through points; gives [point, direction] for 0..1
function path(pts) {
  const n = pts.length - 1, P = i => pts[clamp(i, 0, n)];
  const f = t => { const x = clamp(t) * n, i = Math.min(n - 1, Math.floor(x)), u = x - i, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
    return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };
  return t => [f(t), unit(sub(f(Math.min(1, t + .004)), f(Math.max(0, t - .004))))];
}
const table = (pairs, n = 256) => {            // a fast look-up of a curve given by [x, y] pairs
  const a = pairs[0][0], b = pairs[pairs.length - 1][0], v = Float64Array.from({ length: n + 2 }, (_, i) => key(a + (b - a) * Math.min(i, n) / n, pairs));
  return x => { const q = clamp((x - a) / (b - a)) * n, i = q | 0; return v[i] + (v[i + 1] - v[i]) * (q - i); };
};

// a tube along points: horns, teeth, claws, legs
function tube(shape, pts, radius, { sides = 12, rings = 24, mat = 2, flat = 1, up = [0, 1, 0], uv = 0, about = null, fourth = 1, paint = null } = {}) {
  const f = path(pts), r = typeof radius === 'function' ? radius : t => lerp(radius[0], radius[1], t);
  let N = null, far = 0, last = null; const first = shape.m.length / 2;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, [p, T] = f(t);
    N = N ? unit(sub(N, mul(T, dot(N, T)))) : unit(sub(up, mul(T, dot(up, T))));
    if (last) far += len(sub(p, last)); last = p;
    const B = cross(T, N), R = Math.max(r(t), 1e-4), slope = (r(Math.min(1, t + .01)) - r(Math.max(0, t - .01))) / (len(sub(f(Math.min(1, t + .01))[0], f(Math.max(0, t - .01))[0])) || 1);
    for (let k = 0; k <= sides; k++) {
      const a = k / sides * TAU, c = Math.cos(a), s = Math.sin(a), q = add(mul(N, c * R), mul(B, s * R * flat));
      shape.corner([...add(p, q), fourth], unit(sub(add(mul(N, c), mul(B, s / flat)), mul(T, slope))), paint || [far, k / sides, t, uv], mat, about ? about(add(p, q)) : 1);
      if (i && k) { const w = sides + 1, z = first + i * w + k; shape.quad(z, z - 1, z - 1 - w, z - w); }
    }
  }
  return shape;
}

// turns "how far is this point from the surface" into triangles (surface nets)
function solid(f, lo, hi, step, corner) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / step) + 1), [X, Y, Z] = n, g = new Float32Array(X * Y * Z), id = new Int32Array(X * Y * Z).fill(-1), S = [1, X, X * Y];
  for (let z = 0, c = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++, c++) g[c] = f(lo[0] + x * step, lo[1] + y * step, lo[2] + z * step);
  const quads = [], e = step * .35;
  const slope = p => unit([f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)]);
  for (let z = 0; z < Z - 1; z++) for (let y = 0; y < Y - 1; y++) for (let x = 0; x < X - 1; x++) {
    const c = x + y * S[1] + z * S[2]; let s = [0, 0, 0], k = 0;
    for (let a = 0; a < 3; a++) for (let j = 0; j < 4; j++) {         // the twelve edges of this little cube
      const b = (a + 1) % 3, d = (a + 2) % 3, o = [0, 0, 0]; o[b] = j & 1; o[d] = j >> 1;
      const i = c + o[0] + o[1] * S[1] + o[2] * S[2], u = g[i], v = g[i + S[a]];
      if (u < 0 !== v < 0) { o[a] = u / (u - v); s = add(s, o); k++; }
    }
    if (!k) continue;
    let p = [lo[0] + (x + s[0] / k) * step, lo[1] + (y + s[1] / k) * step, lo[2] + (z + s[2] / k) * step];
    for (let r = 0; r < 2; r++) p = mad(p, slope(p), -clamp(f(...p), -step, step) * .8);
    id[c] = corner(p, slope(p), f);
  }
  for (let z = 1; z < Z - 1; z++) for (let y = 1; y < Y - 1; y++) for (let x = 1; x < X - 1; x++) {
    const c = x + y * S[1] + z * S[2];
    for (let a = 0; a < 3; a++) if (g[c] < 0 !== g[c + S[a]] < 0) { const b = S[(a + 1) % 3], d = S[(a + 2) % 3]; quads.push([id[c], id[c - b], id[c - b - d], id[c - d]]); }
  }
  return quads;
}

// ways to sculpt with distances: melt two forms together, carve one out of another, and a few basic forms
const melt = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * h * k / 6; };
const carve = (a, b, k) => -melt(-a, b, k);
const ball = (x, y, z, c, r) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r;
const egg = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = Math.hypot(a, b, d), g = Math.hypot(a / r[0], b / r[1], d / r[2]); return g < 1e-6 ? -Math.min(...r) : k * (k - 1) / g; };
const bone = (x, y, z, a, b, r, q) => { const d = sub(b, a), t = clamp(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / dot(d, d)); return Math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) - lerp(r, q, t); };
const hex = (s, k = 1) => [1, 3, 5].map(i => Math.pow(parseInt(s.substr(i, 2), 16) / 255, 2.2) * k);     // a web colour as light

// what a corner is made of (the number in the shader)
const PAINT = 0, METAL = 1, GLOW = 2, GOLD = 3, FUR = 4, EYE = 5, GROUND = 6, SCREEN = 7, CLOTH = 8, PRINT = 9;

// a sculpted form; paint(point, normal) gives colour and roughness, or colour and length of the fur
function sculpt(f, lo, hi, step, paint, mat = PAINT, shape = new Shape()) { solid(f, lo, hi, step, (p, n) => shape.corner(p, n, paint(p, n), mat)).forEach(q => shape.quad(...q)); return shape; }

const warp = (m, p, n) => { const c = [[m[0], m[1], m[2]], [m[4], m[5], m[6]], [m[8], m[9], m[10]]], k = c.map(v => 1 / dot(v, v)); return [at(m, p), unit(add(add(mul(c[0], n[0] * k[0]), mul(c[1], n[1] * k[1])), mul(c[2], n[2] * k[2])))]; };
const ONE = place([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]);
const move = (x, y, z, k = 1) => place([1, 0, 0], [0, 1, 0], [0, 0, 1], [x, y, z], k);

// a box with rounded edges
function block(shape, [w, h, d], r, paint, { m = ONE, mat = PAINT, steps = 3 } = {}) {
  const H = [w / 2, h / 2, d / 2]; r = Math.min(r, ...H); const line = [...Array.from({ length: steps + 1 }, (_, i) => [-1, i / steps - 1]), ...Array.from({ length: steps + 1 }, (_, i) => [1, i / steps])], n = line.length;
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const b = (a + 1) % 3, c = (a + 2) % 3, first = shape.m.length / 2;
    line.forEach(([su, tu]) => line.forEach(([sv, tv]) => { const o = [0, 0, 0], v = [0, 0, 0]; o[a] = s * (H[a] - r); o[b] = su * (H[b] - r); o[c] = sv * (H[c] - r); v[a] = s; v[b] = tu; v[c] = tv; const N = unit(v), [p, q] = warp(m, mad(o, N, r), N); shape.corner(p, q, typeof paint === 'function' ? paint(mad(o, N, r)) : paint, mat); }));
    for (let i = 1; i < n; i++) for (let j = 1; j < n; j++) { const q = first + i * n + j; s > 0 ? shape.quad(q, q - n, q - n - 1, q - 1) : shape.quad(q, q - 1, q - n - 1, q - n); } }
  return shape;
}
// a form turned on a lathe: [radius, height] pairs; whichever way they run, the outside is the outside
function lathe(shape, line, paint, { m = ONE, mat = PAINT, sides = 40, sharp = .6 } = {}) {
  if (line.slice(1).reduce((s, p, i) => s + (p[0] + line[i][0]) * (p[1] - line[i][1]), 0) < 0) line = [...line].reverse();
  const dirs = line.slice(1).map((p, i) => unit([p[1] - line[i][1], line[i][0] - p[0], 0]));
  for (let i = 1; i < line.length; i++) { const own = dirs[i - 1], near = j => dirs[j] && dot(own, dirs[j]) > sharp ? unit(add(own, dirs[j])) : own, ends = [[line[i - 1], near(i - 2)], [line[i], near(i)]], first = shape.m.length / 2;
    ends.forEach(([p, n]) => { for (let k = 0; k <= sides; k++) { const a = k / sides * TAU, c = Math.cos(a), s = Math.sin(a), [q, N] = warp(m, [p[0] * c, p[1], p[0] * s], [n[0] * c, n[1], n[0] * s]); shape.corner(q, N, typeof paint === 'function' ? paint([p[0] * c, p[1], p[0] * s]) : paint, mat); } });
    for (let k = 1; k <= sides; k++) shape.quad(first + k, first + k - 1, first + sides + k, first + sides + k + 1); }
  return shape;
}
function orb(shape, paint, { m = ONE, mat = PAINT, n = 28 } = {}) { const first = shape.m.length / 2; for (let i = 0; i <= n; i++) for (let j = 0; j <= n * 2; j++) { const a = i / n * Math.PI, b = j / n * Math.PI, d = [Math.cos(a), Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b)], [p, q] = warp(m, d, d); shape.corner([...p, 1], q, paint, mat); if (i && j) { const q = first + i * (n * 2 + 1) + j; shape.quad(q, q - 1, q - n * 2 - 2, q - n * 2 - 1); } } return shape; }

// a flat picture that faces +z; box is its place in the page, in parts of the whole
const sheet = (shape, w, h, [u0, v0, u1, v1], m = ONE, mat = PRINT, k = 1) => { const n = warp(m, [0, 0, 0], [0, 0, 1])[1], c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => shape.corner(at(m, [x * w / 2, y * h / 2, 0]), n, [x < 0 ? u0 : u1, y > 0 ? v0 : v1, 0, k], mat)); shape.quad(...c); return shape; };

// three rows of numbers that tell the card how a limb or a tail is bent right now: place and thickness, direction, side
function bend(rows, row, pts, up = [0, 1, 0], size = 1) {
  const f = path(pts); let N = null;
  for (let i = 0; i < 128; i++) { const [p, T] = f(i / 127); N = N ? unit(sub(N, mul(T, dot(N, T)))) : unit(sub(up, mul(T, dot(up, T)))); const o = (row * 128 + i) * 4; rows.set([...p, size], o); rows.set([...T, 0], o + 512); rows.set([...N, 0], o + 1024); }
}
// the tube that follows such rows
const hose = (radius, paint, mat = PAINT, { sides = 20, rings = 40, flat = 1 } = {}) => { const s = new Shape(); for (let i = 0; i <= rings; i++) { const t = i / rings, R = Math.max(radius(t), 1e-4), e = .012, slope = (radius(Math.min(1, t + e)) - radius(Math.max(0, t - e))) / (2 * e); for (let k = 0; k <= sides; k++) { const a = k / sides * TAU, c = Math.cos(a), b = Math.sin(a); s.corner([0, c * R, b * R * flat, t], unit([-slope * 2.2, c, b / flat]), paint(t, a), mat); if (i && k) { const q = i * (sides + 1) + k; s.quad(q, q - 1, q - sides - 2, q - sides - 1); } } } return s; };

// ---------------------------------------------------------------- the card

let gl;
function program(vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const m = gl.getShaderInfoLog(s), l = +(m.match(/\d+:(\d+)/) || [0, 1])[1]; throw new Error(m + '\n' + src.split('\n').slice(Math.max(0, l - 3), l + 2).join('\n')); }
    gl.attachShader(p, s);
  }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; let unit_ = 0;
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i), n = a.name.replace('[0]', ''); u[n] = { at: gl.getUniformLocation(p, a.name), type: a.type }; if (a.type === gl.SAMPLER_2D || a.type === gl.SAMPLER_2D_SHADOW) u[n].unit = unit_++; }
  gl.useProgram(p); for (const n in u) if (u[n].unit !== undefined) gl.uniform1i(u[n].at, u[n].unit);
  return { u, set(o) {
    gl.useProgram(p);
    for (const k in o) { const q = u[k], v = o[k]; if (!q || v == null) continue;
      if (q.unit !== undefined) { gl.activeTexture(gl.TEXTURE0 + q.unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(q.at, q.unit); }
      else if (q.type === gl.FLOAT) typeof v === 'number' ? gl.uniform1f(q.at, v) : gl.uniform1fv(q.at, v);
      else if (q.type === gl.INT) gl.uniform1i(q.at, v);
      else if (q.type === gl.FLOAT_VEC2) gl.uniform2fv(q.at, v); else if (q.type === gl.FLOAT_VEC3) gl.uniform3fv(q.at, v); else if (q.type === gl.FLOAT_VEC4) gl.uniform4fv(q.at, v);
      else if (q.type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(q.at, false, v);
    }
    return this;
  } };
}
function texture(w, h, inner, format, type, data = null, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, data);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}
function target(w, h, inner = gl.RGBA16F, format = gl.RGBA, type = gl.HALF_FLOAT, depth = false) {
  const t = { w, h, color: texture(w, h, inner, format, type), fb: gl.createFramebuffer() };
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.color, 0);
  if (depth) { t.depth = texture(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, gl.NEAREST); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t.depth, 0); }
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('target not complete');
  return t;
}
function depthOnly(size, compare = true, w = size, h = size) {
  const t = { w, h, depth: texture(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, compare ? gl.LINEAR : gl.NEAREST), fb: gl.createFramebuffer() };
  if (compare) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t.depth, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  return t;
}
const into = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h); };
let screenVao; const fill = () => { gl.bindVertexArray(screenVao ||= gl.createVertexArray()); gl.disable(gl.DEPTH_TEST); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); };

// 256 x 256 cloudy noise in four colours that repeats without a seam
function cloudy(seed = 5) {
  const n = 256, out = new Uint8Array(n * n * 4), r = dice(seed);
  for (let ch = 0; ch < 4; ch++) {
    const v = new Float32Array(n * n); let lo = 9, hi = -9;
    for (let o = 0, cells = 8, amp = 1; o < 5; o++, cells *= 2, amp *= .5) {
      const g = Float32Array.from({ length: cells * cells }, r), k = cells / n;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const a = x * k, b = y * k, i = a | 0, j = b | 0, u = smooth(0, 1, a - i), w = smooth(0, 1, b - j), G = (p, q) => g[(q % cells) * cells + p % cells];
        v[y * n + x] += amp * lerp(lerp(G(i, j), G(i + 1, j), u), lerp(G(i, j + 1), G(i + 1, j + 1), u), w);
      }
    }
    for (const q of v) { lo = Math.min(lo, q); hi = Math.max(hi, q); }
    v.forEach((q, i) => out[i * 4 + ch] = 255 * (q - lo) / (hi - lo));
  }
  return texture(n, n, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, out, gl.LINEAR, gl.REPEAT);
}
