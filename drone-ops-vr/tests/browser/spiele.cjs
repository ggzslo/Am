// Freies Ausprobieren: node tests/browser/spiele.cjs '<js mit p, foto(name), vor(sek), js(ausdruck), start(platz,{intro})>'
const { chromium } = require('playwright'); const fs = require('fs');
async function oeffne(b, o = {}) {
  const p = await b.newPage({ bypassCSP: !!process.env.URL, viewport: { width: +(process.env.B || 1280), height: +(process.env.H || 720) } }); p.fehler = [];
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|vite|THREE.Clock|AudioContext/.test(m.text())) { p.fehler.push(m.text().slice(0, 500)); if (p.fehler.length < 14) console.log('[' + m.type() + ']', m.text().slice(0, 900)); } }); p.on('pageerror', (e) => { p.fehler.push(e.message); if (p.fehler.length < 14) console.log('FEHLER', e.stack?.slice(0, 900)); });
  if (o.init) await p.addInitScript(o.init); await p.goto(process.env.URL || 'http://127.0.0.1:5173/'); await p.waitForFunction('window.app?.bereit', null, { timeout: 60000 }); await p.evaluate('app.steht = true');
  const js = (t) => p.evaluate((t) => { const r = (0, eval)(t); return r instanceof Promise ? null : r; }, t), vor = (s) => p.evaluate((s) => app.vor(s), s), foto = async (x) => { fs.mkdirSync('.cache/bild', { recursive: true }); await p.evaluate('app.zeig()'); await p.screenshot({ path: `.cache/bild/${x}.png` }); console.log('foto', x); };
  /** beginnt ein Spiel und läuft bis zur Werkstatt */
  const start = async (platz = 'karriere', { intro = false, level, qual } = {}) => { await p.evaluate(({ platz, qual }) => { document.querySelector(`input[value=${platz}]`).checked = true; window.__fertig = null; document.getElementById('schirm').click(); if (qual) app.sp.s.einst.qualitaet = qual; }, { platz, qual }); const bis = async (id) => { for (let i = 0; i < 40; i++) { await vor(0.3); if (await js(`app.modus?.id === '${id}' && !app.spiel.beschaeftigt && !app.spiel.startet`)) return; } throw new Error('Modus nicht erreicht: ' + id); }; const alt = await js('app.sp.s.introGesehen'); if (!alt) { await bis('intro'); if (intro) return; await vor(1); await js('app.modus.ende()'); } await bis('gehen'); if (level) await js(`(() => { let e = 0; for (let l = 1; l < ${level}; l++) app.sp.verdiene(0, 0); app.sp.s.ep = ${level} > 1 ? window.__epFuer(${level}) : 0; })()`); await vor(1); };
  const bis = async (id, max = 60) => { for (let i = 0; i < max; i++) { await vor(0.4); if (await js(`app.modus?.id === '${id}' && !app.spiel.beschaeftigt`)) return true; } throw new Error('Modus nicht erreicht: ' + id); };
  return { p, js, vor, foto, start, bis };
}
module.exports = { oeffne };
if (require.main === module) (async () => {
  fs.mkdirSync('.cache/bild', { recursive: true }); const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), t = Date.now(); let w; setTimeout(() => { console.log('ZEITLIMIT'); process.exit(2); }, +(process.env.MAX || 75) * 1000).unref();
  try { w = await oeffne(b); await (new (Object.getPrototypeOf(async function () {}).constructor)('p', 'js', 'vor', 'foto', 'start', 'bis', process.argv[2] || fs.readFileSync(0, 'utf8')))(w.p, w.js, w.vor, w.foto, w.start, w.bis); } catch (e) { console.log('ABBRUCH', e.message.slice(0, 1200)); await w?.foto('abbruch').catch(() => {}); }
  console.log(Date.now() - t + 'ms'); await b.close();
})();
