// google/kontakt.gs mit nachgestellten Google-Diensten: Zeile anfügen, Formeln entschärfen, Leeres und Übergroßes ablehnen, Tagesgrenze
const fs = require('fs'), path = require('path'), vm = require('vm');
let zeilen = [], merk = {}, blatt = null, fails = 0;
const S = {appendRow: r => zeilen.push(r), setFrozenRows: () => {}};
const ctx = {Date, JSON, String, Number,
  ContentService: {MimeType: {JSON: 'json'}, createTextOutput: t => ({setMimeType: () => t})},
  LockService: {getScriptLock: () => ({waitLock: () => {}, releaseLock: () => {}})},
  PropertiesService: {getScriptProperties: () => ({getProperty: k => merk[k] || null, setProperty: (k, v) => { merk[k] = v; }, deleteAllProperties: () => { merk = {}; }})},
  Utilities: {formatDate: () => ctx.tag}, tag: '2027-01-08',
  SpreadsheetApp: {getActiveSpreadsheet: () => ({getSheetByName: () => blatt, insertSheet: () => (blatt = S)})}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '../google/kontakt.gs'), 'utf8'), ctx);
const post = d => JSON.parse(ctx.doPost({postData: {contents: typeof d === 'string' ? d : JSON.stringify(d)}})).success;
const check = (n, ok) => { if (!ok) { fails++; console.log('FAIL ' + n); } };
check('erste Nachricht mit Kopfzeile', post({app: 'After the Rift', topic: 'Bug report', message: 'Hallo', details: 'v'}) && zeilen.length === 2 && zeilen[0][3] === 'Nachricht' && zeilen[1][3] === 'Hallo');
for (const f of ['=IMPORTXML("https://x.example","//a")', '+1', '-1', '@x', ' =1+1']) { post({message: f, app: f}); const z = zeilen[zeilen.length - 1]; check('Formel entschärft: ' + f, z[3][0] === "'" && z[1][0] === "'"); }
const vorher = zeilen.length;
check('leer, kaputt, zu groß abgelehnt', !post({message: '  '}) && !post('{') && !post('') && !post({message: 'x'.repeat(30000)}) && !JSON.parse(ctx.doPost()).success && zeilen.length === vorher);
check('gekürzt', post({message: 'y'.repeat(5000)}) && zeilen[zeilen.length - 1][3].length === 4000);
for (let i = 0; i < 200; i++) post({message: 'spam'});
check('Tagesgrenze', zeilen.length === 101 && !post({message: 'noch eine'}));
ctx.tag = '2027-01-09'; check('nächster Tag geht wieder', post({message: 'neu'}));
console.log(fails ? 'FEHLER' : 'ALLE OK'); process.exit(fails ? 1 : 0);
