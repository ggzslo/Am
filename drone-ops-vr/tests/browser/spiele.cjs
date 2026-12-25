// Freies Ausprobieren: node tests/browser/spiele.cjs '<js, läuft mit p (page), foto(name), app-Zugriff über p.evaluate>'
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  fs.mkdirSync('.cache/bild', { recursive: true }); const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const p = await b.newPage({ viewport: { width: +(process.env.B || 1280), height: +(process.env.H || 720) } });
  let n = 0; p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|vite/.test(m.text()) && n++ < 14) console.log('[' + m.type() + ']', m.text().slice(0, 700)); }); p.on('pageerror', (e) => { if (n++ < 14) console.log('FEHLER', e.stack?.slice(0, 900)); });
  const t0 = Date.now(), foto = async (x) => { await p.screenshot({ path: `.cache/bild/${x}.png` }); console.log('foto', x, Date.now() - t0 + 'ms'); }, warte = (ms) => p.waitForTimeout(ms), bereit = () => p.waitForFunction('window.app?.bereit', null, { timeout: 60000 });
  try { await p.goto(process.env.URL || 'http://127.0.0.1:5173/'); await bereit(); await (new (Object.getPrototypeOf(async function () {}).constructor)('p', 'foto', 'warte', process.argv[2]))(p, foto, warte); } catch (e) { console.log('ABBRUCH', e.message.slice(0, 900)); await foto('abbruch').catch(() => {}); }
  await b.close();
})();
