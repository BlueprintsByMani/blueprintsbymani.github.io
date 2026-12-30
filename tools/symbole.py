#!/usr/bin/env python3
"""Pixel-Symbole der Link-Seite (12×12 Raster, Kompass 28×28). X = voll, o = halb durchsichtig. Einzige Quelle: Änderungen nur hier, dann `python3 tools/symbole.py`.

Das Skript schreibt jedes Symbol als SVG in die HTML-Dateien, und zwar zwischen die Marken
<!--symbol:NAME--> und <!--/symbol-->. `python3 tools/symbole.py --pruefen` meldet nur, ob die Seiten aktuell sind.
Motive sind allgemein gehalten (Gamepad, Megafon, Tasse ...), keine Logos der verlinkten Dienste."""
import glob, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

ICONS = {
    # Gamepad: Google Play, App Store und CrazyGames. Steuerkreuz und Tasten spiegelbildlich, je zwei Rasterpunkte vom Rand
    'gamepad': """
............
............
..XXXXXXXX..
.XXXXXXXXXX.
XXX.XXXX.XXX
XX...XX.X.XX
XXX.XXXX.XXX
XXXXXXXXXXXX
XXX......XXX
XX........XX
............
............""",
    # Kompass: nützliche Anwendungen wie Berufskompass und Vertragskompass, steht bei Google Play und App Store
    # auf einem eigenen Feld neben dem Gamepad. Feines Raster 28×28 (ein Punkt je Bildschirmpunkt):
    # Ring mit vier Strichen, helle Nadelspitze nach Nordosten, Gegenspitze halb durchsichtig (o)
    'kompass': """
..........XXXXXXXX..........
........XXXXXXXXXXXX........
......XXXXX..XX..XXXXX......
.....XXX.....XX.....XXX.....
....XXX..............XXX....
...XXX................XXX...
..XXX..................XXX..
..XX...............XX...XX..
.XX.............XXXXX....XX.
.XX..........XXXXXXX.....XX.
XXX.......oXXXXXXXXX.....XXX
XX........ooXXXXXXXX......XX
XX........oooXXXXXX.......XX
XXXX.....oooooXXXXX.....XXXX
XXXX.....ooooooXXXX.....XXXX
XX.......oooooooXX........XX
XX......oooooooooX........XX
XXX.....oooooooooo.......XXX
.XX.....ooooooo..........XX.
.XX....ooooo.............XX.
..XX...oo...............XX..
..XXX..................XXX..
...XXX................XXX...
....XXX..............XXX....
.....XXX.....XX.....XXX.....
......XXXXX..XX..XXXXX......
........XXXXXXXXXXXX........
..........XXXXXXXX..........""",
    # Megafon: Neuigkeiten (Instagram)
    'megafon': """
............
........X...
......XXX..X
....XXXXX.X.
XXXXXXXXX...
XXXXXXXXX.XX
XXXXXXXXX...
.XX.XXXXX.X.
.XX...XXX..X
.XX.....X...
............
............""",
    # Filmstreifen mit Abspielzeichen: Videos (YouTube). Volle Höhe, Löcher in gleichem Abstand,
    # Dreieck senkrecht mittig und eine Spalte rechts der Mitte (optische Mitte eines Dreiecks)
    'film': """
XXXXXXXXXXXX
X.XXXXXXXX.X
XXX......XXX
XXX..X...XXX
X.X..XX..X.X
XXX..XXX.XXX
XXX..XXX.XXX
X.X..XX..X.X
XXX..X...XXX
XXX......XXX
X.XXXXXXXX.X
XXXXXXXXXXXX""",
    # Tasse mit Dampf: Kaffee spendieren
    'tasse': """
..X...X.....
...X...X....
..X...X.....
............
XXXXXXXXX...
XXXXXXXXXXX.
XXXXXXXXX.X.
XXXXXXXXXXX.
XXXXXXXXX...
.XXXXXXX....
..XXXXX.....
XXXXXXXXXX..""",
    # Briefumschlag: Kontaktformular
    'brief': """
............
XXXXXXXXXXXX
XX........XX
X.X......X.X
X..X....X..X
X...X..X...X
X....XX....X
X..........X
X..........X
X..........X
XXXXXXXXXXXX
............""",
    # Pfeil nach rechts: führt zu einer Seite dieser Website (Kontaktformular)
    'weiter': """
............
............
......X.....
.......X....
........X...
.XXXXXXXXX..
........X...
.......X....
......X.....
............
............
............""",
    # Pfeil nach rechts oben: führt zu einer anderen Website
    'raus': """
............
............
....XXXXXX..
........XX..
.......X.X..
......X..X..
.....X...X..
....X....X..
...X........
..X.........
............
............""",
}


RASTER = {12: 'ico', 28: 'ico fein'}   # Rasterweite -> Klasse in style.css: 24 px (2 px je Punkt) und 28 px (1 px je Punkt)


def raster(art):
    rows = art.strip('\n').split('\n')
    n = len(rows)
    if n not in RASTER or any(len(r) != n for r in rows):
        raise ValueError('Raster muss 12×12 oder 28×28 sein')
    return rows


def pfad(rows, zeichen):
    d = []
    for y, r in enumerate(rows):
        for m in re.finditer(re.escape(zeichen) + '+', r):
            b = m.end() - m.start()
            d.append('M%d %dh%dv1h-%dz' % (m.start(), y, b, b))
    return ''.join(d)


def svg(name):
    rows = raster(ICONS[name])
    n = len(rows)
    halb = pfad(rows, 'o')
    return ('<svg class="%s" viewBox="0 0 %d %d" aria-hidden="true" focusable="false" shape-rendering="crispEdges">'
            '<path fill="currentColor" d="%s"/>%s</svg>'
            % (RASTER[n], n, n, pfad(rows, 'X'), '<path fill="currentColor" fill-opacity=".45" d="%s"/>' % halb if halb else ''))


MARKE = re.compile(r'(<!--symbol:([a-z]+)-->)(.*?)(<!--/symbol-->)', re.S)


def einsetzen(text):
    def ersetze(m):
        if m.group(2) not in ICONS:
            raise KeyError('unbekanntes Symbol: ' + m.group(2))
        return m.group(1) + svg(m.group(2)) + m.group(4)
    return MARKE.sub(ersetze, text)


def main():
    pruefen = '--pruefen' in sys.argv[1:]
    veraltet = []
    for p in sorted(glob.glob(os.path.join(ROOT, '*.html'))):
        alt = open(p, encoding='utf-8').read()
        neu = einsetzen(alt)
        if neu != alt:
            veraltet.append(os.path.basename(p))
            if not pruefen:
                open(p, 'w', encoding='utf-8').write(neu)
    if pruefen:
        for v in veraltet:
            print('veraltet: ' + v)
        return 1 if veraltet else 0
    print('aktualisiert: ' + (', '.join(veraltet) or 'nichts'))
    return 0


if __name__ == '__main__':
    sys.exit(main())
