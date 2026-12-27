// node make.mjs [film ...] [--parts folder]     draws the films and packs them into ../../assets (needs ffmpeg)
// Every film becomes an animated AVIF, a WebP for browsers that cannot play that, and one still for people who asked for less motion.
// With --parts the drawn pictures are kept in that folder and used again the next time.
import { spawn, execFileSync } from 'node:child_process'; import { existsSync, mkdirSync, writeFileSync, statSync, mkdtempSync, renameSync, rmSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { tmpdir } from 'node:os'; import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), assets = join(here, '../../assets'), FPS = 24, PARTS = 3;
const FILMS = {
  patch: { scene: 'patch', size: '1290x600', seconds: 20.5, samples: 16, crf: 30, still: 3.1, webp: 860 },
  'patch-small': { scene: 'patch:small', size: '792x594', seconds: 20.5, samples: 14, crf: 33 },
  marble: { scene: 'marble', size: '1290x800', seconds: 14, samples: 16, crf: 27, still: 5, webp: 860 },
  'marble-small': { scene: 'marble:small', size: '792x1320', seconds: 14, samples: 14, crf: 30 },
  dragons: { scene: 'dragons', size: '1290x288', seconds: 16, samples: 20, crf: 36, still: 11.35, webp: 860, clear: true },
  'dragons-small': { scene: 'dragons:small', size: '792x304', seconds: 16, samples: 20, crf: 36, clear: true },
  letter: { scene: 'letter', size: '380x304', seconds: 6, samples: 24, crf: 34, still: 1.2, webp: 380, clear: true },
};
const args = process.argv.slice(2), at = args.indexOf('--parts'), parts = at < 0 ? mkdtempSync(join(tmpdir(), 'films-')) : args[at + 1]; if (at >= 0) args.splice(at, 2); mkdirSync(parts, { recursive: true });
const run = (cmd, list) => new Promise((ok, no) => spawn(cmd, list, { stdio: 'inherit', env: { ...process.env, SVT_LOG: '1' } }).once('close', c => c ? no(new Error(`${cmd} stopped with ${c}`)) : ok()));
const ff = (...list) => run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...list]), list = name => join(parts, `${name}.txt`);

async function draw(name, f) {                                               // the parts are drawn side by side; parts that exist already are used again
  const frames = Math.round(f.seconds * FPS), cut = i => Math.round(frames * i / PARTS), file = i => join(parts, `${name}-${i}.mkv`), todo = [...Array(PARTS).keys()].filter(i => !existsSync(file(i)));
  await Promise.all(todo.map(async i => { const half = join(parts, `${name}-${i}.half.mkv`); const go = () => run('node', [join(here, 'render.mjs'), f.scene, '--size', f.size, '--from', cut(i), '--to', cut(i + 1), '--samples', f.samples, ...(f.clear ? ['--clear'] : []), '--out', half]); await go().catch(go); renameSync(half, file(i)); }));
  writeFileSync(list(name), [...Array(PARTS).keys()].map(i => `file '${file(i).replaceAll('\\', '/')}'`).join('\n'));
}
// Every picture on the page has the same rounded corners and thin line. A film gets both here, and stays transparent outside the corners.
// A clear film has no background at all: its master holds the colours above and, below them, how solid every point is.
function corners(name, w, h) {
  const unit = w / (w < 1000 ? 440 : 860), r = 17.5 * unit, step = d => Math.min(1, Math.max(0, .5 - d));
  const image = (what, channels, dot) => { const px = Buffer.alloc(w * h * channels); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = Math.abs(x + .5 - w / 2) - w / 2 + r, b = Math.abs(y + .5 - h / 2) - h / 2 + r, d = Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r;      // distance to the edge, below 0 inside
    for (const v of dot(d)) px[i++] = v; }
    const file = join(parts, `${name}-${what}.pnm`); writeFileSync(file, Buffer.concat([Buffer.from(`P${channels > 1 ? 6 : 5}\n${w} ${h}\n255\n`), px])); return file; };
  return { colour: image('colour', 3, () => [0x2B, 0x3D, 0x63]), line: image('line', 3, d => Array(3).fill(Math.round(255 * (1 - step(d + unit))))), inside: image('inside', 1, d => [Math.round(255 * step(d))]) };
}
async function pack(name, f) {
  const [w, h] = f.size.split('x').map(Number), seconds = f.seconds, to = n => join(assets, n), jobs = [], c = f.clear ? null : corners(name, w, h);
  const inputs = ['-f', 'concat', '-safe', '0', '-i', list(name), ...(c ? ['-i', c.colour, '-i', c.line] : [])], shape = c ? ['-loop', '1', '-framerate', String(FPS), '-t', String(seconds), '-i', c.inside] : [];
  const film = c ? '[0:v]format=gbrp10le[a];[1:v]format=gbrp10le[b];[2:v]format=gbrp10le[c];[a][b][c]maskedmerge' : `[0:v]format=gbrp10le,split[a][b];[b]crop=${w}:${h}:0:${h},extractplanes=g[solid];[a]crop=${w}:${h}:0:0`;
  jobs.push(ff(...inputs, ...shape, '-filter_complex', `${film},scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p10le,setparams=color_primaries=bt709:color_trc=iec61966-2-1:colorspace=bt709:range=tv[film];${c ? '[3:v]format=gray16le,format=gray10le' : '[solid]format=gray10le'},setparams=range=pc:colorspace=bt709[inside]`,
    '-map', '[film]', '-map', '[inside]', '-g', '999', '-c:v:0', 'libsvtav1', '-preset:v:0', '4', '-crf:v:0', String(f.crf), '-svtav1-params:v:0', 'tune=0:lp=5', '-c:v:1', 'libaom-av1', '-crf:v:1', c ? '12' : '32', '-cpu-used:v:1', c ? '8' : '6', '-loop', '0', to(`${name}.avif`)));
  if (f.webp) { const small = (first, last) => [...inputs, ...(c ? ['-i', c.inside] : []), '-filter_complex', `${film}[film];${c ? '[3:v]' : `[solid]${first}`}format=gray[inside];[film]${first}format=gbrp[film8];[film8][inside]alphamerge${last}[out]`, '-map', '[out]'];
    jobs.push(ff(...small('fps=12,', `,scale=${f.webp}:-2:flags=lanczos`), '-c:v', 'libwebp_anim', '-quality', '46', '-compression_level', '5', '-loop', '0', to(`${name}.webp`)), ff(...small(`select=eq(n\\,${Math.round(f.still * FPS)}),`, ''), '-frames:v', '1', '-c:v', 'libwebp', '-quality', '84', to(`${name}-still.webp`))); }
  await Promise.all(jobs);
  const films = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=nb_frames', '-of', 'csv=p=0', to(`${name}.avif`)]).toString().trim().split(/\s+/).map(parseFloat), want = Math.round(seconds * FPS);
  if (Math.max(...films) !== want) throw new Error(`${name}.avif has ${Math.max(...films)} pictures, not ${want}`);
  for (const n of [`${name}.avif`, ...(f.webp ? [`${name}.webp`, `${name}-still.webp`] : [])]) console.log(n.padEnd(20), (statSync(to(n)).size / 1024).toFixed(0).padStart(6), 'KB');
}
const wanted = Object.entries(FILMS).filter(([n]) => !args.length || args.includes(n));
for (const [n, f] of wanted) if (f.scene) await draw(n, f);
for (const [n, f] of wanted) await pack(n, f);
if (at < 0) rmSync(parts, { recursive: true });                              // the untouched pictures need about a gigabyte
