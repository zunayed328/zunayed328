// node render.mjs <film> [--out file.png|file.mkv] [--size 1290x780] [--at 1,2.5,3] [--from 0 --to 100 --fps 24] [--samples 8] [--grid 3] [--clear]
// Without options it draws one good moment, as <film>.png. With --clear there is no background: a video then holds the colours above and, below them, how solid every point is.
// Opens film.html in a browser without a window, draws every frame on the graphics card and hands it to ffmpeg.
import { spawn } from 'node:child_process'; import { createServer } from 'node:http'; import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs'; import { join, extname, dirname } from 'node:path'; import { tmpdir } from 'node:os'; import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), arg = Object.fromEntries(process.argv.slice(3).join(' ').split('--').filter(Boolean).map(s => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ') || true]; }));
const name = process.argv[2], [w, h] = (arg.size || (name.endsWith(':small') ? '792x594' : '1290x600')).split('x').map(Number), fps = +(arg.fps || 24), samples = +(arg.samples || 8), out = arg.out || `${name.replace(':', '-')}.png`;
if (!arg.at && !arg.to) arg.at = '3.1';
const times = arg.at ? arg.at.split(',').map(Number) : Array.from({ length: arg.to - (arg.from || 0) }, (_, i) => (+(arg.from || 0) + i) / fps);
const nap = ms => new Promise(r => setTimeout(r, ms));
const raw = ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'x2bgr10le', '-s', `${w}x${arg.clear ? h * 2 : h}`, '-r', String(fps), '-i', '-'], cols = +(arg.grid || 1);
const ff = spawn('ffmpeg', [...raw, ...(out.endsWith('.png') ? ['-vf', `vflip${arg.clear ? `,split[a][b];[a]crop=${w}:${h}:0:0,format=gbrp[c];[b]crop=${w}:${h}:0:${h},format=gray[d];[c][d]alphamerge` : ''}${times.length > 1 ? `,tile=${cols}x${Math.ceil(times.length / cols)}` : ''}`, '-frames:v', '1', '-pix_fmt', arg.clear ? 'rgba' : 'rgb24'] : ['-vf', 'vflip', '-c:v', 'ffv1', '-level', '3', '-pix_fmt', 'gbrp10le']), out], { stdio: ['pipe', 'inherit', 'inherit'] });
const server = createServer((q, r) => {
  if (q.method === 'POST') { const b = []; q.on('data', d => b.push(d)); q.on('end', () => { const d = Buffer.concat(b); const done = () => r.end('ok'); ff.stdin.write(d) ? done() : ff.stdin.once('drain', done); }); return; }
  const f = join(here, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(here) || !existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('content-type', { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' }[extname(f)] || 'application/octet-stream'); r.end(readFileSync(f));
}).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r)); const port = server.address().port;
const browser = [process.env.BROWSER_EXE, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(f => f && existsSync(f));
const user = mkdtempSync(join(tmpdir(), 'film-')), dbg = 9300 + Math.floor(Math.random() * 600);
const b = spawn(browser, ['--headless=new', '--no-first-run', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', `--remote-debugging-port=${dbg}`, `--user-data-dir=${user}`, 'about:blank'], { stdio: 'ignore' });
let page; for (let i = 0; i < 80 && !page; i++) { await nap(150); try { page = (await (await fetch(`http://127.0.0.1:${dbg}/json`)).json()).find(x => x.type === 'page'); } catch { } }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let id = 0; const wait = new Map();
ws.onmessage = m => { const d = JSON.parse(m.data); if (wait.has(d.id)) { wait.get(d.id)(d.result || {}); wait.delete(d.id); } else if (d.method === 'Runtime.consoleAPICalled') console.log('page:', ...d.params.args.map(a => a.value ?? a.description)); else if (d.method === 'Runtime.exceptionThrown') console.log('page error:', d.params.exceptionDetails.exception?.description); };
const send = (method, params = {}) => new Promise((r, no) => { const late = setTimeout(() => no(new Error(`no answer from the browser for ${name}`)), 9e4); wait.set(++id, d => { clearTimeout(late); r(d); }); ws.send(JSON.stringify({ id, method, params })); });
const js = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
let code = 0;
try {
  await send('Runtime.enable'); await send('Page.enable'); await send('Page.navigate', { url: `http://127.0.0.1:${port}/film.html` }); for (let i = 0; i < 50 && !(await js('typeof boot').catch(() => 0) === 'function'); i++) await nap(100);
  const a = Date.now(); console.log(name, await js(`boot(${JSON.stringify(name)},${w},${h},${JSON.stringify(arg)})`), `ready in ${((Date.now() - a) / 1000).toFixed(1)} s`);
  let ms = 0; for (const t of times) ms += await js(`frame(${t},${samples},${arg.shutter || .5 / fps})`);
  console.log(`${times.length} frames, ${(ms / times.length).toFixed(0)} ms each`);
} catch (e) { console.log(String(e.message).slice(0, 1800)); code = 1; }
ff.stdin.end(); await new Promise(r => ff.once('close', r)); try { await Promise.race([send('Browser.close'), nap(3000)]); } catch { } b.kill(); server.close(); await nap(400); try { rmSync(user, { recursive: true, force: true, maxRetries: 5 }); } catch { }
process.exit(code);
