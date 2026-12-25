#!/usr/bin/env python3
"""Lægger manglende interne links ind i brødteksten. Kan køres igen: et link sættes kun ind,
hvis siden ikke allerede linker til målet i <main>."""
import re, os, glob, json
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(R)
D = json.loads(re.search(r'window\.SELSKABER=(\[.*?\]);', open('index.html').read(), re.S).group(1))
NAVN = {s['slug']: s['navn'] for s in D}
BLOG = {}
for f in sorted(glob.glob('blog/*/index.html')):
    t = open(f).read(); h = re.search(r'<h1[^>]*>(.*?)</h1>', t, re.S)
    BLOG['/' + os.path.dirname(f) + '/'] = re.sub(r'<[^>]+>', '', h.group(1)).strip()
SAM = [os.path.basename(os.path.dirname(f)) for f in glob.glob('sammenlign/*/index.html')]
T = {'/skiftetjek/': 'Skiftetjek: syv ting at tjekke, når du har skiftet',
     '/hvad-koster-el-om-maaneden/': 'Hvad koster el om måneden?',
     '/flytning-el/': 'Flytning: sådan tilmelder du strøm',
     '/flytning-el/andel-energi/': 'Flytning hos Andel Energi',
     '/flere-elselskaber/': 'Priser hos 9 små og lokale elselskaber',
     '/prishistorik/': 'Prishistorik for hvert elselskab',
     '/kwh-pris/': 'Hvad koster 1 kWh inkl. afgifter?',
     '/billigste-elselskab/': 'Se det billigste elselskab',
     '/elforbrug/': 'Elforbrug: hvor meget strøm bruger dine apparater?',
     '/hvornaar-er-stroemmen-billigst/': 'Hvornår er strømmen billigst?',
     '/elpriser/': 'Elpriser time for time i dag',
     '/skift-elselskab/': 'Sådan skifter du elselskab'}
T.update(BLOG)

def rel(fra, til):
    r = os.path.relpath(til.strip('/') or '.', fra.strip('/') or '.')
    return ('' if r == '.' else r + '/') if til != '/' else os.path.relpath('.', fra.strip('/') or '.') + '/'

def har(main, fra, til):
    for h in re.findall(r'<a [^>]*href="([^"#?]+)', main):
        if h.startswith(('http', 'mailto')): continue
        p = os.path.normpath(os.path.join(fra, h)); p = p if p.endswith('/') else p + '/'
        if p == til: return True
    return False

def tilfoej(sti, links, overskrift='Se også'):
    """links: [(mål, tekst)]"""
    f = sti.strip('/') + '/index.html' if sti != '/' else 'index.html'
    if not os.path.exists(f): return 0
    t = open(f).read(); a = t.find('<main'); b = t.find('</main>'); main = t[a:b]
    nye = [(m, x) for m, x in links if m != sti and os.path.exists((m.strip('/') + '/index.html')) and not har(main, sti, m)]
    if not nye: return 0
    # loft: højst 8 punkter i 'Læs også' og 5 i 'Se også', så listerne ikke vokser
    gl = re.findall(r'<h2[^>]*>(Læs også|Se også|Næste skridt)</h2>\s*<ul>(.*?)</ul>', main, re.S)
    if gl:
        plads = (8 if gl[-1][0] == 'Læs også' else 5) - gl[-1][1].count('<li>')
        nye = nye[:max(0, plads)]
        if not nye: return 0
    li = ''.join('<li><a href="%s">%s</a></li>' % (rel(sti, m), x) for m, x in nye)
    m = list(re.finditer(r'<h2[^>]*>(Læs også|Se også)</h2>\s*<ul>(.*?)</ul>', main, re.S))
    if m:
        k = a + m[-1].end() - len('</ul>')
        t = t[:k] + li + t[k:]
    else:
        baand = main.rfind('<div class="bred"><div class="baand">')
        slut = re.search(r'\n?</div></div>\s*$', main)
        if baand > 0:
            k = a + baand
            t = t[:k] + '<div class="bred se-ogsaa"><h2>%s</h2><ul>%s</ul></div>\n' % (overskrift, li) + t[k:]
        elif slut:
            k = a + slut.start()
            t = t[:k] + '\n<h2>%s</h2><ul>%s</ul>' % (overskrift, li) + t[k:]
        else:
            print('  ingen plads:', sti); return 0
    open(f, 'w').write(t); return len(nye)

n = 0
for slug, navn in NAVN.items():
    L = [('/opsig/%s/' % slug, 'Sådan opsiger du %s' % navn),
         ('/prisvagt/', 'Få besked, hvis %s ændrer prisen' % navn),
         ('/skiftetjek/', T['/skiftetjek/']), ('/hvad-koster-el-om-maaneden/', T['/hvad-koster-el-om-maaneden/'])]
    if slug == 'andel-energi': L.insert(1, ('/flytning-el/andel-energi/', T['/flytning-el/andel-energi/']))
    L += [('/sammenlign/%s/' % s, '%s eller %s?' % tuple(NAVN.get(x, x) for x in s.split('-vs-'))) for s in SAM if slug in s.split('-vs-')]
    n += tilfoej('/elselskaber/%s/' % slug, L, 'Næste skridt')
    L = [('/skiftetjek/', T['/skiftetjek/']), ('/flytning-el/', 'Flytter du? Sådan tilmelder du strøm'),
         ('/elselskaber/%s/' % slug, 'Anmeldelse af %s' % navn), ('/prishistorik/', T['/prishistorik/'])]
    L += [('/sammenlign/%s/' % s, '%s eller %s?' % tuple(NAVN.get(x, x) for x in s.split('-vs-'))) for s in SAM if slug in s.split('-vs-')]
    n += tilfoej('/opsig/%s/' % slug, L)
for s in SAM:
    x, y = s.split('-vs-')
    L = [('/opsig/%s/' % x, 'Sådan opsiger du %s' % NAVN.get(x, x)), ('/opsig/%s/' % y, 'Sådan opsiger du %s' % NAVN.get(y, y))]
    L += [('/sammenlign/%s/' % o, '%s eller %s?' % tuple(NAVN.get(z, z) for z in o.split('-vs-'))) for o in SAM if o != s and (x in o.split('-vs-') or y in o.split('-vs-'))]
    L += [('/prishistorik/', T['/prishistorik/']), ('/skiftetjek/', T['/skiftetjek/'])]
    n += tilfoej('/sammenlign/%s/' % s, L)
for b in BLOG:
    L = [(o, BLOG[o]) for o in BLOG if o != b] + [('/hvad-koster-el-om-maaneden/', T['/hvad-koster-el-om-maaneden/']), ('/kwh-pris/', T['/kwh-pris/']), ('/elforbrug/', T['/elforbrug/']), ('/hvornaar-er-stroemmen-billigst/', T['/hvornaar-er-stroemmen-billigst/'])]
    n += tilfoej(b, L)
EKSTRA = {
 '/elforbrug/': list(BLOG.items()),
 '/elpriser/': [(k, T[k]) for k in ['/hvad-koster-el-om-maaneden/', '/billigste-elselskab/', '/blog/opladning-af-elbil-hjemme-pris/']],
 '/skift-elselskab/': [(k, T[k]) for k in ['/skiftetjek/', '/flytning-el/', '/prishistorik/', '/hvad-koster-el-om-maaneden/']],
 '/bedste-elselskab/': [(k, T[k]) for k in ['/flere-elselskaber/', '/prishistorik/', '/skiftetjek/']],
 '/elselskab-uden-abonnement/': [(k, T[k]) for k in ['/flere-elselskaber/', '/prishistorik/', '/hvad-koster-el-om-maaneden/']],
 '/elselskab-uden-binding/': [(k, T[k]) for k in ['/flere-elselskaber/', '/skiftetjek/']],
 '/el-til-elbil/': [(k, T[k]) for k in ['/blog/opladning-af-elbil-hjemme-pris/', '/hvad-koster-el-om-maaneden/', '/hvornaar-er-stroemmen-billigst/']],
 '/el-til-varmepumpe/': [(k, T[k]) for k in ['/blog/elgulvvarme-stroemforbrug/', '/blog/elradiator-stroemforbrug/', '/hvad-koster-el-om-maaneden/']],
 '/hvornaar-er-stroemmen-billigst/': [(k, T[k]) for k in ['/blog/hvad-koster-en-vask-og-toerring/', '/blog/opvaskemaskine-stroemforbrug/', '/blog/opladning-af-elbil-hjemme-pris/']],
 '/prisvagt/': [(k, T[k]) for k in ['/prishistorik/', '/skiftetjek/', '/billigste-elselskab/']],
 '/skiftetjek/': [(k, T[k]) for k in ['/flytning-el/', '/hvad-koster-el-om-maaneden/', '/prishistorik/']],
 '/flere-elselskaber/': [(k, T[k]) for k in ['/prishistorik/', '/skift-elselskab/', '/hvad-koster-el-om-maaneden/']],
 '/hvad-koster-el-om-maaneden/': [(k, T[k]) for k in ['/blog/hvad-koster-en-vask-og-toerring/', '/blog/opladning-af-elbil-hjemme-pris/', '/blog/elradiator-stroemforbrug/', '/flytning-el/']],
 '/flytning-el/': [(k, T[k]) for k in ['/hvad-koster-el-om-maaneden/', '/skiftetjek/']],
 '/kwh-pris/': [(k, T[k]) for k in ['/blog/hvad-koster-100-watt-i-timen/', '/hvornaar-er-stroemmen-billigst/']],
}
for s in ['/elaftale-hus/', '/elaftale-lejlighed/', '/elaftale-raekkehus/', '/elaftale-familie-elbil/', '/fastpris-el/', '/fastpris-eller-variabel/', '/nettarif/', '/elafgift/', '/introtilbud/']:
    EKSTRA.setdefault(s, []).extend([(k, T[k]) for k in ['/hvad-koster-el-om-maaneden/', '/flytning-el/' if 'elaftale' in s else '/kwh-pris/']])
for s, L in EKSTRA.items(): n += tilfoej(s, L)
print('nye links:', n)
