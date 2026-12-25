// Sichtprüfung: node tests/browser/schau.cjs <gebiet> <qualität> '<json-liste der ansichten>' [extra]
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [, , g, q, liste, extra = ''] = process.argv; fs.mkdirSync('.cache/bild', { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  p.on('console', (m) => { if (m.type() !== 'debug' && !/vite/.test(m.text())) console.log('[' + m.type() + ']', m.text().slice(0, 1500)); }); p.on('pageerror', (e) => { console.log('FEHLER', e.message, e.stack?.slice(0, 900)); process.exit(1); });
  await p.goto(`http://127.0.0.1:5173/ansicht.html?g=${g}&q=${q}${extra}`); await p.waitForFunction('window.bereit', null, { timeout: 50000 });
  for (const [i, v] of JSON.parse(liste).entries()) { const t = Date.now(); const r = await p.evaluate((v) => window.zeig(v), v); await p.screenshot({ path: `.cache/bild/${g}_${v.n || i}.png` }); console.log(v.n || i, r, Date.now() - t + 'ms'); }
  await b.close();
})();
