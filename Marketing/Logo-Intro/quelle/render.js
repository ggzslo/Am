// Usage: node render.js <outDir> <w> <h> <frames: e.g. "0-119" or "12,36,60"> [msaa] [sub]
// Renders frames of the webhafen intro with headless Chromium (software WebGL) to PNG.
const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
const ROOT = __dirname;
const [outDir, w, h, framesArg, msaa = '4', subArg = 'auto'] = process.argv.slice(2);
const FPS = 24;
function parseFrames(a) { const o = []; for (const part of a.split(',')) { const m = part.split('-').map(Number); if (m.length === 2) for (let i = m[0]; i <= m[1]; i++) o.push(i); else o.push(m[0]); } return o; }
const mime = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json' };
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--disable-renderer-backgrounding'] });
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  page.on('console', (m) => console.log('[page]', m.text()));
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.route('http://local/**', (route) => {
    const p = path.join(ROOT, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!fs.existsSync(p)) return route.fulfill({ status: 404, body: 'nf' });
    route.fulfill({ status: 200, body: fs.readFileSync(p), headers: { 'content-type': mime[path.extname(p)] || 'application/octet-stream' } });
  });
  await page.goto(`http://local/index.html?w=${w}&h=${h}&msaa=${msaa}${process.env.EXTRA||''}`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 300000 });
  page.setDefaultTimeout(0);
  for (const f of parseFrames(framesArg)) {
    const t = f / FPS;
    let sub = subArg === 'auto' ? ((t > 3.44 && t < 4.56) ? 6 : 1) : +subArg;
    const t0 = Date.now();
    await page.evaluate(([t, f, sub]) => window.renderFrame(t, f, sub), [t, f, sub]);
    await page.screenshot({ path: path.join(outDir, `f${String(f).padStart(4, '0')}.png`), type: 'png' });
    console.log(`frame ${f} t=${t.toFixed(3)} sub=${sub} ${(Date.now() - t0) / 1000}s`);
  }
  await browser.close();
})();
