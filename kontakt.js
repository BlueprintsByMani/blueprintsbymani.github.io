/* Kontaktformular: sendet direkt in eine private Google-Tabelle, ohne E-Mail-Programm. Gegenstück: google/kontakt.gs
   Aus dem Spiel: contact.html?app=after-the-rift&topic=translation&v=00.73&lang=ru&pf=android. Nur bekannte Werte werden übernommen.
   Kein fremdes Skript, nur ein Aufruf beim Senden. Fragt bewusst nicht nach Name oder Mail-Adresse. */
(function () {
  var ZIEL = 'ADRESSE_FEHLT';   // Adresse der Web-App aus Google Apps Script (https://script.google.com/macros/s/…/exec); öffentlich, kein Passwort
  var FRIST = 20000;   // ms, danach gilt das Senden als fehlgeschlagen
  var APPS = {'after-the-rift': 'After the Rift', 'berufskompass': 'Berufskompass', 'vertragskompass': 'Vertragskompass', 'other': 'Something else'};
  var TOPICS = {bug: 'Bug report', translation: 'Translation error', question: 'Question', idea: 'Idea or feedback', privacy: 'Privacy request', other: 'Other'};
  var LANGS = {de: 'German', en: 'English', fr: 'French', es: 'Spanish', ru: 'Russian'};
  var PLATFORMS = {android: 'Android app', crazygames: 'CrazyGames', web: 'Browser'};
  var $ = function (id) { return document.getElementById(id); };
  var q = new URLSearchParams(location.search), details = [], laeuft = false;
  if (APPS.hasOwnProperty(q.get('app'))) $('app').value = q.get('app');
  if (TOPICS.hasOwnProperty(q.get('topic'))) $('topic').value = q.get('topic');
  if (/^\d{1,3}\.\d{1,3}$/.test(q.get('v') || '')) details.push('Version: ' + q.get('v'));
  if (LANGS.hasOwnProperty(q.get('lang'))) details.push('Game language: ' + LANGS[q.get('lang')]);
  if (PLATFORMS.hasOwnProperty(q.get('pf'))) details.push('Platform: ' + PLATFORMS[q.get('pf')]);
  if (details.length) { $('info').textContent = details.join(' · '); $('info-box').hidden = false; }

  function daten() {   // als Text gesendet: So fragt der Browser nicht vorher nach, das könnte Apps Script nicht beantworten
    return JSON.stringify({app: APPS[$('app').value], topic: TOPICS[$('topic').value], message: $('msg').value.trim(), details: details.join(' · ')});
  }
  function melden(art) {
    $('gesendet').hidden = art !== 'gesendet';
    $('fehler').hidden = art !== 'fehler';
    $('formular').hidden = art === 'gesendet';
    $('senden').disabled = laeuft;
    $('senden').textContent = laeuft ? 'Sending…' : 'Send message';
  }
  $('kf').addEventListener('submit', function (e) {
    e.preventDefault();
    if (laeuft) return;
    if (!$('msg').value.trim()) { $('msg').value = ''; $('msg').reportValidity(); return; }
    if ($('website').value) { melden('gesendet'); return; }   // Falle für Spam-Programme: Menschen sehen das Feld nicht
    laeuft = true; melden('');
    var ab = new AbortController(), uhr = setTimeout(function () { ab.abort(); }, FRIST);
    fetch(ZIEL, {method: 'POST', body: daten(), signal: ab.signal, credentials: 'omit', referrerPolicy: 'origin'})
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (a) { if (!a || a.success !== true) throw new Error('abgelehnt'); laeuft = false; $('msg').value = ''; melden('gesendet'); $('gesendet').focus(); })
      .catch(function () { laeuft = false; melden('fehler'); })   // der Text bleibt stehen
      .then(function () { clearTimeout(uhr); });
  });
  $('nochmal').addEventListener('click', function () { melden(''); $('msg').focus(); });
})();
