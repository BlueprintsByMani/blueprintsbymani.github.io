/* Kontaktformular der Website: schreibt jede Nachricht als Zeile in die private Google-Tabelle, zu der dieses Skript gehört.
   Einrichten: Tabelle > Erweiterungen > Apps Script > diesen Text einfügen > Bereitstellen > Neue Bereitstellung > Web-App,
   ausführen als „Ich“, Zugriff „Jeder“. Die Adresse kommt nach kontakt.js (ZIEL). Sie ist öffentlich und kann nur Zeilen anfügen, nichts lesen. */
var BLATT = 'Nachrichten';
var KOPF = ['Eingang', 'App', 'Thema', 'Nachricht', 'Angaben aus dem Spiel', 'Erledigt'];
var LAENGE = {app: 40, topic: 40, message: 4000, details: 200};
var MAX_JE_TAG = 100;   // Schutz vor Spam: danach nimmt das Skript bis zum nächsten Tag nichts mehr an

/* Text statt Formel: Eine Nachricht, die mit = + - @ beginnt, darf in der Tabelle nichts ausrechnen oder nachladen */
function alsText(x, max) {
  var s = String(x === undefined || x === null ? '' : x).slice(0, max).trim();
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}
function antwort(ok) {
  return ContentService.createTextOutput(JSON.stringify({success: ok})).setMimeType(ContentService.MimeType.JSON);
}
function doPost(e) {
  var sperre = LockService.getScriptLock();
  try {
    var roh = e && e.postData && e.postData.contents;
    if (!roh || roh.length > 20000) return antwort(false);
    var d = JSON.parse(roh);
    if (!d || !String(d.message || '').trim()) return antwort(false);
    sperre.waitLock(10000);
    var merk = PropertiesService.getScriptProperties();
    var tag = 'n-' + Utilities.formatDate(new Date(), 'Europe/Berlin', 'yyyy-MM-dd');
    var n = Number(merk.getProperty(tag) || 0);
    if (n >= MAX_JE_TAG) return antwort(false);
    if (n === 0) merk.deleteAllProperties();
    var mappe = SpreadsheetApp.getActiveSpreadsheet();
    var blatt = mappe.getSheetByName(BLATT);
    if (!blatt) { blatt = mappe.insertSheet(BLATT); blatt.appendRow(KOPF); blatt.setFrozenRows(1); }
    blatt.appendRow([new Date(), alsText(d.app, LAENGE.app), alsText(d.topic, LAENGE.topic), alsText(d.message, LAENGE.message), alsText(d.details, LAENGE.details), '']);
    merk.setProperty(tag, String(n + 1));
    return antwort(true);
  } catch (f) {
    return antwort(false);
  } finally {
    sperre.releaseLock();
  }
}
