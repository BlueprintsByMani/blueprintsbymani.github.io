// Darstellung aller Seiten im Browser (Chromium über Playwright): kein seitliches Scrollen, alle Bilder geladen,
// keine Fehler in der Konsole, keine fremden Anfragen, Knöpfe der Link-Seite groß genug zum Tippen, Kontaktformular (Betreff, Angaben aus dem Spiel). Aufruf über tools/pruefen.py.
const {chromium} = require('playwright');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SEITEN = ['index.html', 'impressum.html', 'privacy.html', 'datenschutz.html', 'contact.html'];
const BREITEN = [320, 390, 768, 1280];
const MIN_TIPP = 48;   // Mindesthöhe eines Knopfs in CSS-Pixeln (Android-Empfehlung 48 dp)

(async () => {
  const fails = [];
  let n = 0;
  const check = (name, ok, info) => { n++; if (ok) console.log('ok   ' + name); else { fails.push(name); console.log('FAIL ' + name + (info !== undefined ? ' – ' + JSON.stringify(info) : '')); } };
  const b = await chromium.launch();
  for (const w of BREITEN) {
    const ctx = await b.newContext({viewport: {width: w, height: 800}, deviceScaleFactor: 1});
    const p = await ctx.newPage();
    for (const s of SEITEN) {
      const errs = [], fremd = [];
      p.removeAllListeners('console'); p.removeAllListeners('pageerror'); p.removeAllListeners('request');
      p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
      p.on('pageerror', e => errs.push(String(e)));
      p.on('request', r => { if (!r.url().startsWith('file://') && !r.url().startsWith('data:')) fremd.push(r.url()); });
      await p.goto('file://' + path.join(ROOT, s), {waitUntil: 'load'});
      const r = await p.evaluate(() => {
        const vw = window.innerWidth;
        const imgs = [...document.images].filter(i => !i.complete || !i.naturalWidth).map(i => i.getAttribute('src'));
        const breit = [...document.body.querySelectorAll('*')].filter(e => { const q = e.getBoundingClientRect(); return q.width && q.right > vw + 0.5; })
          .slice(0, 3).map(e => e.tagName + '.' + e.className);
        const knoepfe = [...document.querySelectorAll('.lnk')].map(e => Math.round(e.getBoundingClientRect().height));
        const sym = document.querySelector('.kopf .sym');
        return {sw: document.documentElement.scrollWidth, vw, imgs, breit, knoepfe, sym: sym ? sym.getBoundingClientRect().width : null};
      });
      const t = s + ' @' + w;
      check(t + ': kein seitliches Scrollen', r.sw <= r.vw && !r.breit.length, {sw: r.sw, vw: r.vw, breit: r.breit});
      check(t + ': Bilder geladen', !r.imgs.length, r.imgs);
      check(t + ': keine Fehler', !errs.length, errs);
      check(t + ': keine fremden Anfragen', !fremd.length, fremd);
      if (s === 'index.html') {
        check(t + ': sieben Knöpfe (mit Kontakt), je mindestens ' + MIN_TIPP + ' px hoch', r.knoepfe.length === 7 && r.knoepfe.every(h => h >= MIN_TIPP), r.knoepfe);
        check(t + ': Symbol 114 px', r.sym === 114, r.sym);
      }
      if (s === 'contact.html') {
        const h = await p.evaluate(() => [...document.querySelectorAll('#senden, .kf select, .kf textarea')].map(e => Math.round(e.getBoundingClientRect().height)));
        check(t + ': Knöpfe und Felder mindestens ' + MIN_TIPP + ' px hoch', h.length === 4 && h.every(x => x >= MIN_TIPP), h);
      }
    }
    await ctx.close();
  }
  // Kontaktformular: sendet direkt. Google ist hier nachgestellt, der echte Versand wird nach dem Einrichten von Hand geprüft
  const ctx = await b.newContext({viewport: {width: 390, height: 800}});
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  const datei = 'file://' + path.join(ROOT, 'contact.html');
  let antwort = {status: 200, body: '{"success":true}'}, post = [];
  const ZIEL = 'https://script.google.com/macros/s/TEST/exec';
  await p.route('**/kontakt.js', r => r.fulfill({contentType: 'text/javascript', body: require('fs').readFileSync(path.join(ROOT, 'kontakt.js'), 'utf8').replace(/var ZIEL = '[^']*'/, "var ZIEL = '" + ZIEL + "'")}));
  await p.route('https://script.google.com/**', async r => { post.push(r.request().postData() || ''); if (antwort === null) return r.abort();
    await r.fulfill({status: antwort.status, body: antwort.body, contentType: 'application/json', headers: {'Access-Control-Allow-Origin': '*'}}); });
  const lage = () => p.evaluate(() => { const s = id => { const q = document.getElementById(id).getBoundingClientRect(); return q.height > 0; };
    return {gesendet: s('gesendet'), fehler: s('fehler'), form: s('formular'), info: document.getElementById('info').textContent, msg: document.getElementById('msg').value, zu: document.getElementById('senden').disabled}; });
  const angaben = d => { try { return JSON.parse(d); } catch (e) { return {}; } };
  await p.goto(datei + '?app=after-the-rift&topic=translation&v=00.73&lang=ru&pf=android');
  await p.click('#senden');
  check('Kontakt: ohne Nachricht wird nichts gesendet', post.length === 0, post.length);
  await p.fill('#msg', 'Hallo Mani'); await p.click('#senden'); await p.waitForTimeout(300);
  let r = await lage();
  check('Kontakt: Meldung nach dem Senden', r.gesendet && !r.form && !r.fehler && post.length === 1, r);
  const an = angaben(post[0]);
  check('Kontakt: alle Angaben in der Nachricht', an.app === 'After the Rift' && an.topic === 'Translation error' && an.message === 'Hallo Mani' && /00\.73.*Russian.*Android app/.test(an.details) && Object.keys(an).length === 4, post[0]);
  for (const [name, a] of [['Ablehnung', {status: 429, body: '{"success":false}'}], ['success false', {status: 200, body: '{"success":false}'}], ['kein Netz', null]]) {
    antwort = a; await p.goto(datei); await p.fill('#msg', 'bleibt stehen'); await p.click('#senden'); await p.waitForTimeout(300);
    r = await lage();
    check('Kontakt: Fehler bei ' + name + ', Text bleibt stehen', r.fehler && r.form && !r.gesendet && !r.zu && r.msg === 'bleibt stehen', r);
  }
  antwort = {status: 200, body: '{"success":true}'}; post = [];
  await p.click('#senden'); await p.waitForTimeout(300); await p.click('#nochmal'); r = await lage();
  check('Kontakt: zweiter Versuch und weitere Nachricht', post.length === 1 && r.form && !r.gesendet && r.msg === '', r);
  await p.goto(datei + '?app=x&topic=%3Cb%3E&v=1.2.3&lang=xx&pf=%3Cscript%3E');
  r = await lage();
  check('Kontakt: unbekannte Werte aus der Adresse werden nicht übernommen', !r.info, r);
  post = []; await p.fill('#msg', 'Spam'); await p.evaluate(() => { document.getElementById('website').value = 'x'; }); await p.click('#senden'); await p.waitForTimeout(200);
  check('Kontakt: Spam-Falle sendet nichts', post.length === 0, post.length);
  // alle drei Anwendungen auswählbar; Auswahlliste und Skript müssen dieselben kennen
  const js = require('fs').readFileSync(path.join(ROOT, 'kontakt.js'), 'utf8');
  const imSkript = [.../var APPS = \{(.*?)\};/.exec(js)[1].matchAll(/'([\w-]+)':/g)].map(m => m[1]);
  await p.goto(datei);
  const inListe = await p.evaluate(() => [...document.querySelectorAll('#app option')].map(o => o.value));
  check('Kontakt: alle Anwendungen auswählbar', JSON.stringify(inListe) === JSON.stringify(imSkript) && ['after-the-rift', 'berufskompass', 'vertragskompass'].every(x => inListe.includes(x)), {inListe, imSkript});
  for (const x of ['berufskompass', 'vertragskompass']) {
    await p.goto(datei + '?app=' + x);
    check('Kontakt: Vorauswahl ' + x, await p.evaluate(() => document.getElementById('app').value) === x, x);
  }
  check('Kontakt: keine Fehler', !errs.length, errs);
  await ctx.close();
  // Knopf zur Startseite: nur mit ?web=1, sonst kein Weg zur Startseite (Google Play)
  const zc = await b.newContext({viewport: {width: 320, height: 800}});
  const z = await zc.newPage();
  const zLesen = () => z.evaluate(() => ({sichtbar: [...document.querySelectorAll('.zurueck')].filter(e => e.getBoundingClientRect().height >= 48).length,
    start: [...document.querySelectorAll('a[href]')].filter(a => /(index\.html|\/)([?#]|$)/.test(a.getAttribute('href')) && !/^(https?|mailto|tel):/.test(a.getAttribute('href'))).length,
    sw: document.documentElement.scrollWidth}));
  for (const s of SEITEN.slice(1)) {
    const u = 'file://' + path.join(ROOT, s);
    for (const q of ['', '?web=0', '?app=after-the-rift&v=00.73']) {
      await z.goto(u + q);
      const r = await zLesen();
      check('Startseiten-Knopf: aus bei ' + s + q, r.sichtbar === 0 && r.start === 0, r);
    }
    await z.goto(u + '?web=1');
    const r = await zLesen();
    check('Startseiten-Knopf: an bei ' + s + '?web=1', r.sichtbar === 2 && r.start === 2 && r.sw <= 320, r);
  }
  await z.goto('file://' + path.join(ROOT, 'index.html'));
  await z.click('.fuss a[href^="privacy"]'); await z.click('.foot a[href^="datenschutz"]'); await z.click('.foot a[href^="impressum"]');
  await z.click('.zurueck');
  check('Startseiten-Knopf: Weg Start, Datenschutz, Impressum, Start', /index\.html$/.test(z.url()), z.url());
  await zc.close();
  await b.close();
  if (fails.length) { console.log('FEHLER (' + fails.length + ' von ' + n + ')'); process.exit(1); }
  console.log('ALLE OK (' + n + ')');
})().catch(e => { console.log('FAIL Abbruch – ' + e); process.exit(1); });
