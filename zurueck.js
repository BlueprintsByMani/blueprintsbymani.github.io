/* Knopf „Back to start page“ auf Impressum, Datenschutz und Kontakt.
   Die Apps öffnen dieselben Seiten. Dort darf kein Weg zur Startseite mit dem Kaffee-Link führen (Google Play).
   Deshalb ist der Knopf im HTML versteckt und ohne Ziel. Er erscheint nur mit ?web=1, das allein die Links der Startseite mitgeben.
   Der Zusatz wandert beim Wechsel zwischen den Unterseiten mit. Es wird nichts gespeichert. */
(function () {
  if (new URLSearchParams(location.search).get('web') !== '1') return;
  document.querySelectorAll('a.zurueck').forEach(function (a) { a.href = 'index.html'; });
  document.querySelectorAll('.zurueck-zeile').forEach(function (z) { z.hidden = false; });
  document.querySelectorAll('a[href]').forEach(function (a) {
    var t = /^((?:impressum|privacy|datenschutz|contact)\.html)(#.*)?$/.exec(a.getAttribute('href'));
    if (t) a.setAttribute('href', t[1] + '?web=1' + (t[2] || ''));
  });
})();
