'use strict';
// Fire and sparks: soft points that are carried by a swirling wind.
// The path of every point is worked out from the start of the film, so each frame is always the same.

const FIRE_VS = TOP + `
layout(location=0) in vec4 a_a; layout(location=1) in vec4 a_b; layout(location=2) in vec4 a_c;   // place+size, speed+age, seed+heat+stretch+kind
uniform mat4 u_vp,u_view; uniform float u_dt; out vec2 q; out vec3 w; flat out vec4 c; flat out float age,size;
void main(){ vec3 p=a_a.xyz+a_b.xyz*u_dt; vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vec3 X=vec3(u_view[0][0],u_view[1][0],u_view[2][0]),Y=vec3(u_view[0][1],u_view[1][1],u_view[2][1]);
  vec2 d=vec2(dot(a_b.xyz,X),dot(a_b.xyz,Y)); float l=length(d); d=l>1e-4?d/l:vec2(1.,0.);
  w=p+((X*d.x+Y*d.y)*k.x*(1.+a_c.z*l)+(Y*d.x-X*d.y)*k.y)*a_a.w; q=k; c=a_c; age=a_b.w; size=a_a.w; gl_Position=u_vp*vec4(w,1.); }`;
const FIRE_FS = TOP + `
in vec2 q; in vec3 w; flat in vec4 c; flat in float age,size; uniform sampler2D u_noise,u_seen; uniform vec2 u_near; uniform float u_time,u_power,u_clear; out vec4 o;
float far(float z){ return 2.*u_near.x*u_near.y/(u_near.y+u_near.x-(z*2.-1.)*(u_near.y-u_near.x)); }
vec3 blue(float h){ return h<.35?mix(vec3(.004,.008,.07),vec3(.018,.080,.62),h/.35):h<.7?mix(vec3(.018,.080,.62),vec3(.10,.50,1.7),(h-.35)/.35):mix(vec3(.10,.50,1.7),vec3(1.9,3.0,4.2),(h-.7)/.3); }
vec3 gold(float h){ return h<.35?mix(vec3(.10,.018,.002),vec3(.70,.17,.015),h/.35):h<.7?mix(vec3(.70,.17,.015),vec3(1.6,.80,.20),(h-.35)/.35):mix(vec3(1.6,.80,.20),vec3(3.2,2.7,1.8),(h-.7)/.3); }
void main(){
  float r=dot(q,q); if(r>1.) discard; int kind=int(c.w+.5); bool warm=kind>=10; if(warm) kind-=10;
  float gap=far(texelFetch(u_seen,ivec2(gl_FragCoord.xy),0).r)-far(gl_FragCoord.z); if(gap<0.) discard;
  float a,h,cover=0.;
  if(kind==0){                                                           // a tongue of flame, eaten away by noise as it ages
    vec2 s=vec2(c.x*7.13,c.x*3.71),k=(texture(u_noise,q*.10+s.yx+vec2(age*.22,0.)).rg-.5)*.34;
    float n=texture(u_noise,q*vec2(.13,.21)+s+k-vec2(age*.34,0.)).r,m=texture(u_noise,q*vec2(.33,.50)+s.yx+k*1.7-vec2(age*.6,0.)).g;
    float f=((1.-abs(2.*n-1.))*.66+m*.46)*(1.-r)*1.42,edge=mix(.20,.92,age); a=smoothstep(edge,edge+.34,f)*smoothstep(0.,.05,age);
    h=clamp(c.y*(1.05-age)*(.30+f*.78),0.,1.); a*=.80*clamp(gap/(size*.6),0.,1.); cover=.9; }
  else if(kind==1){ a=exp(-r*4.5)*(1.-smoothstep(.55,1.,age))*5.*c.y; h=clamp(1.-age*.75,0.,1.); a*=1.-r; }   // a spark
  else { a=pow(1.-r,3.)*c.y; h=.62; a*=.35; }                            // a soft glow
  vec3 l=(warm?gold(h):blue(h))*a*u_power; o=vec4(l,max(min(a*cover,1.),u_clear*(1.-exp(-1.7*max(l.r,max(l.g,l.b))))));
  if(u_clear>.5&&kind==1){ float s=min(a*u_power*.5,1.); o=vec4(mix(vec3(.05,.30,1.25),vec3(.62,1.10,1.9),smoothstep(3.2,4.6,a))*s,s); } }`;   // without a sky behind it a spark is a blue dot with a pale heart

// a swirling wind on a repeating grid: the curl of random numbers, so nothing piles up anywhere
const wind = (() => {
  const n = 24, r = dice(11), pot = Array.from({ length: 3 }, () => Float32Array.from({ length: n ** 3 }, () => r() * 2 - 1)), id = (x, y, z) => ((x + n) % n) + ((y + n) % n) * n + ((z + n) % n) * n * n, f = new Float32Array(n ** 3 * 3);
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = (c, a) => pot[c][id(x + (a === 0), y + (a === 1), z + (a === 2))] - pot[c][id(x - (a === 0), y - (a === 1), z - (a === 2))]; f.set([d(2, 1) - d(1, 2), d(0, 2) - d(2, 0), d(1, 0) - d(0, 1)].map(v => v * .5), id(x, y, z) * 3); }
  return (px, py, pz, out) => { const X = Math.floor(px), Y = Math.floor(py), Z = Math.floor(pz), u = smooth(0, 1, px - X), v = smooth(0, 1, py - Y), w = smooth(0, 1, pz - Z), m = a => ((a % n) + n) % n; out[0] = out[1] = out[2] = 0;
    for (let c = 0; c < 8; c++) { const i = c & 1, j = c >> 1 & 1, k = c >> 2, g = (i ? u : 1 - u) * (j ? v : 1 - v) * (k ? w : 1 - w), o = (m(X + i) + m(Y + j) * n + m(Z + k) * n * n) * 3; out[0] += f[o] * g; out[1] += f[o + 1] * g; out[2] += f[o + 2] * g; } return out; };
})();

const copyDepth = s => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, s.hdr.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, s.seen.fb); gl.blitFramebuffer(0, 0, s.w, s.h, 0, 0, s.w, s.h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); into(s.hdr); };

class Points {
  constructor(max = 9000, seed = 3) {
    this.max = max; this.seed = seed; this.prog = program(FIRE_VS, FIRE_FS); this.data = new Float32Array(max * 12); this.vao = gl.createVertexArray(); this.buffer = gl.createBuffer();
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); this.restart();
  }
  restart() { this.list = []; this.t = 0; this.dice = dice(this.seed); this.owed = {}; }
  // rule(t) gives the sources that are open now
  run(to, rule, dt = 1 / 96) {
    if (to < this.t - 1e-6) this.restart();
    const w = [0, 0, 0], r = this.dice, bell = () => (r() + r() + r() - 1.5) * .8;
    while (this.t < to - 1e-6) {
      const t = this.t;
      for (const s of rule(t)) { const due = (this.owed[s.name] || 0) + s.rate * dt, n = Math.floor(due); this.owed[s.name] = due - n;
        for (let i = 0; i < n && this.list.length < this.max; i++) { const at_ = s.spot ? s.spot(r) : s.from, d = s.aim ? unit(add(s.aim, [bell() * s.spread, bell() * s.spread, bell() * s.spread])) : unit([bell(), bell(), bell()]), v = s.speed * (.72 + .5 * r());
          this.list.push({ p: mad(add(at_, [bell() * s.wide, bell() * s.wide, bell() * s.wide]), d, v * dt * r()), v: add(mul(d, v), s.carry || [0, 0, 0]), age: 0, life: s.life * (.65 + .6 * r()), from: s.size[0] * (.7 + .6 * r()), to: s.size[1] * (.6 + .8 * r()), seed: r(), heat: s.heat ?? 1, drag: s.drag ?? 1.5, stir: s.stir ?? 6, stretch: s.stretch ?? 0, kind: s.kind || 0 }); } }
      for (const q of this.list) { q.age += dt; const a = q.age / q.life, k = Math.exp(-q.drag * dt), f = 1.35; wind(q.p[0] * f + t * .7, q.p[1] * f - t * .5, q.p[2] * f + 5, w); const s = q.stir * Math.min(1, a * 3 + .1) * dt;
        q.v = [q.v[0] * k + w[0] * s, q.v[1] * k + w[1] * s, q.v[2] * k + w[2] * s]; q.p = mad(q.p, q.v, dt); }
      this.list = this.list.filter(q => q.age < q.life); this.t += dt;
    }
  }
  draw(s, { power = 1, extra = [] } = {}) {
    const all = [...this.list.map(q => { const a = q.age / q.life; return [...q.p, lerp(q.from, q.to, Math.sqrt(a)), ...q.v, a, q.seed, q.heat, q.stretch, q.kind]; }), ...extra].slice(0, this.max); if (!all.length) return;
    if (s.i === 0) { const [ex, ey, ez] = s.eye, d = a => (a[0] - ex) ** 2 + (a[1] - ey) ** 2 + (a[2] - ez) ** 2; all.sort((a, b) => d(b) - d(a)); let i = 0; for (const a of all) { this.data.set(a, i); i += 12; } gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, i)); this.count = all.length; this.t0 = s.t; }
    copyDepth(s);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST); this.prog.set({ u_vp: s.vp, u_view: s.view, u_dt: s.now - s.t, u_noise: s.noise, u_seen: s.seen.depth, u_near: [s.near, s.far], u_time: s.t, u_power: power, u_clear: s.clear ? 1 : 0 });
    gl.bindVertexArray(this.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
  }
}
