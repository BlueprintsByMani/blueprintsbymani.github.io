// Vorschaubild für geteilte Links (og:image), 1200×630: Symbol über dem Schriftzug auf Weiß mit Raster. Untereinander und mittig,
// damit auch ein quadratischer Ausschnitt aus der Mitte (manche Messenger) beides vollständig zeigt.
// Aufruf: NODE_PATH=$(npm root -g) node tools/vorschau.js  → schreibt assets/bbm-vorschau.png
// Größen sind ganzzahlige Vielfache der Logo-Raster (Symbol 3 × 114 px, Schriftzug 2 × 316 px), damit die Pixel scharf bleiben.
const {chromium} = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');

const ROOT = path.resolve(__dirname, '..');
const a = f => 'file://' + path.join(ROOT, 'assets', f);
const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
html,body{margin:0;width:1200px;height:630px;overflow:hidden}
body{background:#fff;background-image:linear-gradient(to right,rgba(90,66,230,.07) 2px,transparent 2px),linear-gradient(to bottom,rgba(90,66,230,.07) 2px,transparent 2px);
  background-size:48px 48px;background-position:-2px -2px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:40px}
.s{width:342px;height:342px}.w{width:632px;height:72px}
</style></head><body><img class="s" src="${a('bbm-symbol.svg')}"><img class="w" src="${a('bbm-schriftzug.svg')}"></body></html>`;

(async () => {
  const tmp = path.join(os.tmpdir(), 'bbm-vorschau.html');
  fs.writeFileSync(tmp, html);
  const b = await chromium.launch();
  const p = await b.newPage({viewport: {width: 1200, height: 630}, deviceScaleFactor: 1});
  await p.goto('file://' + tmp, {waitUntil: 'load'});
  await p.screenshot({path: path.join(ROOT, 'assets', 'bbm-vorschau.png')});
  await b.close();
  console.log('assets/bbm-vorschau.png geschrieben');
})();
