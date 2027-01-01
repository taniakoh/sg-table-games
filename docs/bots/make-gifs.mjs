// node docs/bots/make-gifs.mjs [name...]
// Records the scenes in gifs.js with Chrome. Set CHROME if it is not in the usual place.
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const names = process.argv.slice(2);
const SCALE = 1.25;
const browser = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', '--allow-file-access-from-files', '--no-first-run',
  `--user-data-dir=${await mkdtemp(join(tmpdir(), 'bot-gifs-'))}`, new URL('gifs.html', import.meta.url).href]);
const address = await new Promise((resolve, reject) => {
  let out = '';
  browser.stderr.on('data', (d) => { out += d; const m = out.match(/ws:\/\/\S+/); if (m) resolve(m[0]); });
  browser.on('exit', () => reject(new Error(`Chrome stopped: ${out}`)));
});
try {
  const pages = await (await fetch(`http://${new URL(address).host}/json`)).json();
  const socket = new WebSocket(pages.find((p) => p.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => socket.addEventListener('open', r));
  const waiting = new Map();
  let last = 0;
  socket.addEventListener('message', (m) => { const r = JSON.parse(m.data); waiting.get(r.id)?.(r); waiting.delete(r.id); });
  const send = async (method, params = {}) => {
    const r = await new Promise((resolve) => { waiting.set(++last, resolve); socket.send(JSON.stringify({ id: last, method, params })); });
    if (r.error || r.result.exceptionDetails) throw new Error(JSON.stringify(r.error ?? r.result.exceptionDetails));
    return r.result;
  };
  const run = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value;
  await send('Emulation.setDeviceMetricsOverride', { width: 880, height: 500, deviceScaleFactor: SCALE, mobile: false });
  // Chrome can answer before it has opened the page.
  for (let i = 0; !(await run('typeof SCENES === "object" && document.readyState === "complete"')); i++) {
    if (i > 100) throw new Error('gifs.html did not load');
    await new Promise((r) => setTimeout(r, 100));
  }
  await run('Promise.all([...document.fonts].map((f) => f.load())).then(() => 1)');
  for (const name of names.length ? names : await run('Object.keys(SCENES)')) {
    const delay = await run(`load(${JSON.stringify(name)})`);
    const frames = [];
    for (let i = 0; i < delay.length; i++) {
      await run(`draw(${i})`);
      frames.push(Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    }
    const gif = await sharp(frames, { join: { animated: true } }).gif({ delay, loop: 0, dither: 0, colours: 128, effort: 7 }).toBuffer();
    await writeFile(fileURLToPath(new URL(`${name}.gif`, import.meta.url)), gif);
    console.log(`${name}.gif`, `${frames.length} frames`, `${(delay.reduce((a, b) => a + b) / 1000).toFixed(0)} s`, `${(gif.length / 1024).toFixed(0)} KB`);
  }
} finally {
  browser.kill();
}
