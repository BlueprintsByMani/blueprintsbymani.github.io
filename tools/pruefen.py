#!/usr/bin/env python3
"""Ein Befehl für alle Prüfungen der Website. Ohne „ALLES OK“ keine neue Version.

  python3 tools/pruefen.py

Prüft: Pflichtdateien, Aufbau jeder Seite, alle Verweise, keine fremden Inhalte, Regeln für die Rechtstexte,
die Knöpfe der Link-Seite, Platzhalter, Pixel-Symbole, Dokumente und die Darstellung im Browser (tests/t_darstellung.js,
braucht Node mit Playwright, global oder über NODE_PATH). Rückgabe 0 = fehlerfrei, sonst 1."""
import glob, os, re, subprocess, sys
from html.parser import HTMLParser
from urllib.parse import urlsplit

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
SEITEN = ['index.html', 'impressum.html', 'privacy.html', 'datenschutz.html', 'contact.html']
RECHT = ['impressum.html', 'privacy.html', 'datenschutz.html']
# Kontaktformular; die Apps öffnen es (Website-Knopf, Hinweis zu Übersetzungen), daher gelten dort dieselben Regeln wie für die Rechtstexte
APP_SEITEN = RECHT + ['contact.html']
# Website auf Englisch; Impressum zweisprachig, Datenschutz englisch (privacy.html) und deutsch (datenschutz.html, maßgeblich)
SPRACHE = {'index.html': 'en', 'impressum.html': 'en', 'privacy.html': 'en', 'datenschutz.html': 'de', 'contact.html': 'en'}
START_PFLICHT = {'impressum.html', 'privacy.html', 'contact.html'}   # von der Startseite aus verlinkt
PFLICHT = SEITEN + ['style.css', 'zurueck.js', 'kontakt.js', '.nojekyll', 'LIZENZEN.md', 'README.md']
ADRESSE = 'https://blueprintsbymani.github.io/'
# Knöpfe der Link-Seite in dieser Reihenfolge; der Knopf „kontakt“ führt auf eine Seite dieser Website (INTERN)
DIENSTE = ['google-play', 'app-store', 'crazygames', 'instagram', 'youtube', 'kaffee', 'kontakt']
INTERN = {'kontakt': 'contact.html?web=1'}
# Zahlungs- und Unterstützerdienste: nur auf der Startseite erlaubt, nie in den Rechtstexten (Google Play)
ZAHLUNG = re.compile(r'(ko-fi\.com|buymeacoffee\.com|paypal\.(me|com)|patreon\.com|stripe\.com|github\.com/sponsors|liberapay\.com)', re.I)
PLATZHALTER = re.compile(r'\[(Vorname|Nachname|Straße|PLZ|Telefon|USt)|\bTODO\b|lorem ipsum|href="#"', re.I)
LEER = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
fehler = []
JAHRE = set()   # Jahr im ©-Vermerk aller Seiten, muss überall gleich sein


def melde(gruppe, befunde, info=''):
    print(('FEHLER ' if befunde else 'ok     ') + gruppe + (' – ' + info if info else ''))
    for b in befunde:
        print('         ' + b)
        fehler.append(gruppe + ': ' + b)


def lies(p):
    return open(p, encoding='utf-8').read()


class Seite(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stapel, self.befunde, self.tags = [], [], []
        self.titel, self.in_titel = '', False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.tags.append((tag, a, self.getpos()[0]))
        if tag == 'title':
            self.in_titel = True
        if tag not in LEER:
            self.stapel.append((tag, self.getpos()[0]))

    def handle_startendtag(self, tag, attrs):
        self.tags.append((tag, dict(attrs), self.getpos()[0]))

    def handle_endtag(self, tag):
        if tag == 'title':
            self.in_titel = False
        if tag in LEER:
            return
        if not self.stapel or self.stapel[-1][0] != tag:
            offen = self.stapel[-1] if self.stapel else ('nichts', 0)
            self.befunde.append('Zeile %d: </%s> schließt %s aus Zeile %d' % (self.getpos()[0], tag, offen[0], offen[1]))
            # weiter prüfen: bis zum passenden Tag zurückgehen, falls vorhanden
            for i in range(len(self.stapel) - 1, -1, -1):
                if self.stapel[i][0] == tag:
                    del self.stapel[i:]
                    break
        else:
            self.stapel.pop()

    def handle_data(self, d):
        if self.in_titel:
            self.titel += d


def lokal(ziel):
    """Pfad im Repo für einen Verweis, oder None für externe, Anker, mailto und tel."""
    u = urlsplit(ziel)
    if u.scheme in ('mailto', 'tel') or ziel.startswith('#'):
        return None
    if u.scheme in ('http', 'https'):
        if ziel.startswith(ADRESSE):
            return u.path.lstrip('/') or 'index.html'
        return None
    p = u.path or 'index.html'
    if p in ('./', '.', '/'):
        return 'index.html'
    return p.lstrip('/')


def dateien():
    melde('Pflichtdateien', ['fehlt: ' + p for p in PFLICHT if not os.path.exists(p)])


def seiten():
    for name in SEITEN:
        if not os.path.exists(name):
            continue
        text = lies(name)
        s = Seite()
        s.feed(text)
        s.close()
        bef = list(s.befunde)
        bef += ['nicht geschlossen: <%s> aus Zeile %d' % t for t in s.stapel]
        if not re.search(r'<html lang="%s">' % SPRACHE[name], text):
            bef.append('<html lang="%s"> fehlt' % SPRACHE[name])
        if not s.titel.strip():
            bef.append('<title> fehlt oder ist leer')
        metas = [a for t, a, _ in s.tags if t == 'meta']
        if not any(a.get('charset', '').lower() == 'utf-8' for a in metas):
            bef.append('<meta charset="utf-8"> fehlt')
        if not any(a.get('name') == 'viewport' for a in metas):
            bef.append('<meta name="viewport"> fehlt')
        # Inhaltsregel (CSP), damit nur eigene Skripte laufen und nichts Fremdes geladen wird
        if not re.search(r"<meta charset=\"utf-8\">\n<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; [^\"]*script-src 'self';", text):
            bef.append('Content-Security-Policy fehlt oder steht nicht direkt nach dem Zeichensatz')
        if re.search(r'<script(?![^>]*\bsrc=)|\son\w+="|\sstyle="', text):
            bef.append('Skript oder Gestaltung direkt in der Seite, das sperrt die Content-Security-Policy')
        # eine Datenschutzerklärung für alle Anwendungen, ohne sie einzeln zu nennen
        if name in ('privacy.html', 'datenschutz.html') and re.search(r'After the Rift|Berufskompass|Vertragskompass', text):
            bef.append('Datenschutzerklärung nennt eine einzelne Anwendung')
        hrefs = []
        for t, a, z in s.tags:
            for att in ('href', 'src'):
                v = a.get(att)
                if v is None:
                    continue
                if t != 'a' and urlsplit(v).scheme in ('http', 'https'):
                    bef.append('Zeile %d: fremder Inhalt geladen: <%s %s="%s">' % (z, t, att, v))
                if t == 'a':
                    hrefs.append((v, z))
                    if urlsplit(v).scheme == 'http':
                        bef.append('Zeile %d: unverschlüsselter Link %s' % (z, v))
                p = lokal(v)
                if p is not None and not os.path.exists(p):
                    bef.append('Zeile %d: Ziel fehlt: %s' % (z, v))
            for teil in (a.get('srcset') or '').split(','):   # z. B. Symbol 1x/2x auf der Startseite
                u = teil.strip().split(' ')[0]
                if not u:
                    continue
                if urlsplit(u).scheme in ('http', 'https'):
                    bef.append('Zeile %d: fremder Inhalt in srcset: %s' % (z, u))
                elif not os.path.exists(lokal(u) or ''):
                    bef.append('Zeile %d: Ziel in srcset fehlt: %s' % (z, u))
            if t == 'img' and 'alt' not in a:
                bef.append('Zeile %d: <img> ohne alt' % z)
        for t, a, z in s.tags:   # Vorschaubild und andere absolute Adressen dieser Website
            if t == 'meta' and a.get('property', '').startswith('og:image') and a.get('content', '').startswith('http'):
                p = lokal(a['content'])
                if p is None or not os.path.exists(p):
                    bef.append('Zeile %d: Vorschaubild fehlt: %s' % (z, a['content']))
        ziele = {lokal(v) for v, _ in hrefs}
        if name == 'index.html':
            for pflicht in sorted(START_PFLICHT - ziele):
                bef.append('Startseite verlinkt nicht auf ' + pflicht)
            for v, z in hrefs:
                if lokal(v) in APP_SEITEN and urlsplit(v).query != 'web=1':
                    bef.append('Zeile %d: Link ohne ?web=1, dort fehlt der Knopf zur Startseite: %s' % (z, v))
        else:
            for pflicht in RECHT:
                if pflicht != name and pflicht not in ziele:
                    bef.append('kein Link auf ' + pflicht)
        jahre = set(re.findall(r'© (\d{4})', text))
        if len(jahre) != 1:
            bef.append('© mit Jahr fehlt oder ist mehrdeutig: %s' % sorted(jahre))
        else:
            JAHRE.update(jahre)
        if name in APP_SEITEN:
            for v, z in hrefs:
                if lokal(v) == 'index.html':
                    bef.append('Zeile %d: Seite, die die Apps öffnen, verweist auf die Startseite (%s)' % (z, v))
            # Knopf zur Startseite, im HTML versteckt und ohne Ziel; zurueck.js zeigt ihn nur mit ?web=1
            if text.count('<p class="zurueck-zeile" hidden><a class="btn btn2 zurueck">') != 2 or text.count('class="zurueck-zeile"') != 2:
                bef.append('Knopf zur Startseite fehlt oder ist nicht versteckt (oben und unten)')
            if '<script src="zurueck.js"></script>' not in text:
                bef.append('zurueck.js fehlt')
        for v, z in hrefs:
            if ZAHLUNG.search(v) and name != 'index.html':
                bef.append('Zeile %d: Zahlungsdienst außerhalb der Startseite: %s' % (z, v))
        for m in PLATZHALTER.finditer(text):
            bef.append('Zeile %d: Platzhalter „%s“' % (text.count('\n', 0, m.start()) + 1, m.group(0)))
        melde('Seite ' + name, bef)


def linkseite():
    """Jeder Knopf ist entweder ein Link mit https-Adresse und Pfeil oder ein Kasten mit „folgt“, nie beides."""
    if not os.path.exists('index.html'):
        return
    text, bef, gefunden = lies('index.html'), [], []
    text = re.sub(r'<!--(?!/?symbol)(.*?)-->', '', text, flags=re.S)   # Erklärungen in Kommentaren nicht als Knöpfe zählen
    for m in re.finditer(r'<(a|div) class="lnk([^"]*)"([^>]*)>(.*?)</\1>', text, re.S):
        tag, klassen, rest, inhalt = m.groups()
        d = re.search(r'data-dienst="([^"]+)"', rest)
        dienst = d.group(1) if d else '?'
        gefunden.append(dienst)
        href = re.search(r'href="([^"]*)"', rest)
        aus = ' aus' in klassen + ' '
        if tag == 'a':
            if aus or '>soon<' in inhalt:
                bef.append(dienst + ': Link mit Kennzeichen „aus“ oder „soon“')
            if dienst in INTERN:
                if not href or href.group(1) != INTERN[dienst]:
                    bef.append(dienst + ': Link muss auf %s zeigen' % INTERN[dienst])
            elif not href or not href.group(1).startswith('https://'):
                bef.append(dienst + ': Link ohne https-Adresse')
            if 'class="pf"' not in inhalt:
                bef.append(dienst + ': Pfeil (Symbol raus) fehlt')
        else:
            if not aus or '<span class="tag">soon</span>' not in inhalt or href:
                bef.append(dienst + ': Kasten ohne Adresse braucht Klasse „aus“ und „soon“')
        # bei Google Play und App Store Gamepad und Kompass, damit man dort nicht nur Spiele erwartet
        soll = ['gamepad', 'kompass'] if dienst in ('google-play', 'app-store') else None
        ist = re.findall(r'<!--symbol:([a-z]+)-->', inhalt.split('class="txt"')[0])
        if not ist or (soll and ist != soll) or (not soll and len(ist) != 1):
            bef.append('%s: Symbole %s, erwartet %s' % (dienst, ist, soll or 'eines'))
    if gefunden != DIENSTE:
        bef.append('Knöpfe %s, erwartet %s' % (gefunden, DIENSTE))
    offen = [g for g in gefunden if re.search(r'<div class="lnk[^"]*" data-dienst="%s"' % g, text)]
    melde('Link-Seite', bef, ('%d von %d mit Adresse' % (len(gefunden) - len(offen), len(gefunden))))


def kontakt():
    """Formular schreibt in eine private Google-Tabelle; die Firmen-Mail steht nur für den Fehlerfall da."""
    if not (os.path.exists('contact.html') and os.path.exists('impressum.html')):
        return
    k, js, imp, bef = lies('contact.html'), lies('kontakt.js'), lies('impressum.html'), []
    i = re.search(r'href="mailto:([^"?]+)"', imp)
    if not i or set(re.findall(r'href="mailto:([^"?]+)', k)) != {i.group(1)}:
        bef.append('Mail-Adresse im Formular weicht vom Impressum ab')
    if not re.search(r"ZIEL = 'https://script\.google\.com/macros/s/[\w-]+/exec'", js):
        bef.append('Adresse der Web-App fehlt (kontakt.js, ZIEL)')
    if "connect-src https://script.google.com https://script.googleusercontent.com;" not in k:
        bef.append('Content-Security-Policy erlaubt das Senden an Google nicht')
    for p in ('privacy.html', 'datenschutz.html'):
        if not re.search(r'(Tabelle bei Google|Google spreadsheet)', lies(p)):
            bef.append(p + ' nennt die Google-Tabelle nicht')
    melde('Kontaktformular', bef)


def stil():
    css, bef = lies('style.css'), []
    for m in re.finditer(r'url\(\s*["\']?(https?:)?//|@import', css):
        bef.append('style.css lädt fremde Inhalte: ' + m.group(0))
    for m in re.finditer(r'url\(\s*["\']?([^)"\']+)', css):
        p = m.group(1)
        if not p.startswith(('data:', 'http')) and not os.path.exists(p):
            bef.append('style.css: Datei fehlt: ' + p)
    melde('Gestaltung', bef)


def symbole():
    r = subprocess.run([sys.executable, 'tools/symbole.py', '--pruefen'], capture_output=True, text=True)
    melde('Pixel-Symbole', [z for z in (r.stdout + r.stderr).split('\n') if z.strip()] if r.returncode else [])


# Das Repository ist öffentlich: keine internen Notizen
NOTIZEN = re.compile(r'^(CLAUDE|PROJEKTSTAND|VERLAUF|NOTIZEN)', re.I)
VERMERK = re.compile(r'\bMani:? ?\(?\d|\(Mani\b|\bMani: (?!games)|claude\.ai/')


def dokumente():
    bef = []
    alle = subprocess.run(['git', 'ls-files', '-co', '--exclude-standard'], capture_output=True, text=True).stdout.split('\n')
    for p in alle:
        if not p or not os.path.exists(p):
            continue
        if NOTIZEN.match(os.path.basename(p)):
            bef.append('interne Notiz im öffentlichen Repository: ' + p)
        elif p != 'tools/pruefen.py' and p.endswith(('.html', '.js', '.css', '.py', '.gs', '.md')):
            for nr, z in enumerate(lies(p).split('\n'), 1):
                if VERMERK.search(z):
                    bef.append('interner Vermerk: %s:%d' % (p, nr))
    for p in ['LIZENZEN.md', 'README.md']:
        if not os.path.exists(p):
            continue
        for v in set(re.findall(r'`((?:tools|tests|assets)/[\w./-]+\.\w+|[\w-]+\.(?:html|css|md|svg|png))`', lies(p))):
            if not os.path.exists(v):
                bef.append('%s verweist auf %s, die Datei fehlt' % (p, v))
    melde('Dokumente', bef)


def darstellung():
    env = dict(os.environ)
    if not env.get('NODE_PATH'):
        env['NODE_PATH'] = subprocess.run(['npm', 'root', '-g'], capture_output=True, text=True).stdout.strip()
    try:
        r = subprocess.run(['node', 'tests/t_darstellung.js'], capture_output=True, text=True, timeout=180, env=env)
    except (OSError, subprocess.TimeoutExpired) as e:
        return melde('Darstellung im Browser', ['Test lief nicht: %s' % e])
    zeilen = [z for z in (r.stdout + r.stderr).strip().split('\n') if z.strip()]
    ok = r.returncode == 0 and any(z.startswith('ALLE OK') for z in zeilen)
    melde('Darstellung im Browser', [] if ok else [z for z in zeilen if not z.startswith('ok ')][:12] or ['kein Ergebnis'],
          zeilen[-1] if ok else '')


def jahr():
    melde('Jahr im ©-Vermerk', [] if len(JAHRE) <= 1 else ['unterschiedliche Jahre: %s' % sorted(JAHRE)], ', '.join(sorted(JAHRE)))


def main():
    dateien()
    seiten()
    jahr()
    linkseite()
    kontakt()
    stil()
    symbole()
    dokumente()
    r = subprocess.run(['node', 'tests/t_google.js'], capture_output=True, text=True)
    melde('Google-Skript', [] if r.returncode == 0 else (r.stdout + r.stderr).strip().split('\n')[-8:])
    darstellung()
    print('\n' + ('ALLES OK' if not fehler else 'NICHT IN ORDNUNG (%d Befunde)' % len(fehler)))
    return 1 if fehler else 0


if __name__ == '__main__':
    sys.exit(main())
