/* Kontaktformular: setzt Betreff und Text des mailto-Links; sendet selbst nichts und speichert nichts.
   Aus dem Spiel: contact.html?app=after-the-rift&topic=translation&v=00.73&lang=ru&pf=android. Nur bekannte Werte werden übernommen. */
(function () {
  var MAIL = 'mani.bbm@proton.me';
  var APPS = {'after-the-rift': 'After the Rift', 'berufskompass': 'Berufskompass', 'vertragskompass': 'Vertragskompass', 'other': 'Blueprints by Mani'};
  var TOPICS = {bug: 'Bug report', translation: 'Translation error', question: 'Question', idea: 'Idea or feedback', privacy: 'Privacy request', other: 'Other'};
  var LANGS = {de: 'German', en: 'English', fr: 'French', es: 'Spanish', ru: 'Russian'};
  var PLATFORMS = {android: 'Android app', crazygames: 'CrazyGames', web: 'Browser'};
  var MAX_LINK = 1800;   // längere mailto-Links öffnen manche E-Mail-Programme unter Windows nicht; dann Hinweis auf „Kopieren“
  var $ = function (id) { return document.getElementById(id); };
  var q = new URLSearchParams(location.search), details = [];
  if (APPS.hasOwnProperty(q.get('app'))) $('app').value = q.get('app');
  if (TOPICS.hasOwnProperty(q.get('topic'))) $('topic').value = q.get('topic');
  if (/^\d{1,3}\.\d{1,3}$/.test(q.get('v') || '')) details.push('Version: ' + q.get('v'));
  if (LANGS.hasOwnProperty(q.get('lang'))) details.push('Game language: ' + LANGS[q.get('lang')]);
  if (PLATFORMS.hasOwnProperty(q.get('pf'))) details.push('Platform: ' + PLATFORMS[q.get('pf')]);
  if (details.length) { $('info').textContent = details.join(' · '); $('info-box').hidden = false; }

  function mail() {
    var subject = '[' + APPS[$('app').value] + '] ' + TOPICS[$('topic').value];
    var lines = ['App: ' + APPS[$('app').value], 'Topic: ' + TOPICS[$('topic').value]].concat(details);
    var text = $('msg').value.trim();
    return {subject: subject, body: (text ? text + '\n\n' : '') + '--\n' + lines.join('\n')};
  }
  function update() {
    var m = mail();
    var link = 'mailto:' + MAIL + '?subject=' + encodeURIComponent(m.subject) + '&body=' + encodeURIComponent(m.body.replace(/\r?\n/g, '\r\n'));
    $('senden').href = link;
    $('betreff').textContent = m.subject;
    $('lang-hinweis').hidden = link.length <= MAX_LINK;
  }
  function copy() {
    var m = mail(), all = 'To: ' + MAIL + '\nSubject: ' + m.subject + '\n\n' + m.body;
    var done = function () { $('kopiert').textContent = 'Copied.'; };
    var fallback = function () {
      var t = document.createElement('textarea');
      t.value = all; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); done(); } catch (e) { $('kopiert').textContent = 'Please copy the address and subject by hand.'; }
      t.remove();
    };
    try { navigator.clipboard.writeText(all).then(done, fallback); } catch (e) { fallback(); }
  }
  $('kf').addEventListener('submit', function (e) { e.preventDefault(); });
  ['app', 'topic'].forEach(function (id) { $(id).addEventListener('change', update); });
  $('msg').addEventListener('input', update);
  $('kopieren').addEventListener('click', copy);
  update();
})();
