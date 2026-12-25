#!/usr/bin/env python3
"""Lægger interne links ind i løbende tekst, der hvor emnet bliver nævnt, og fjerner samme mål
fra 'Se også'-listen i bunden. Højst to nye tekstlinks pr. side. Kan køres igen."""
import re, os, glob, json, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R)
D = json.loads(re.search(r'window\.SELSKABER=(\[.*?\]);', open('index.html').read(), re.S).group(1))
NAVN = {s['slug']: s['navn'] for s in D}
REGLER = [  # (mønster, mål, sider der springes over)
 (r'(elregning(?:en)?)', '/hvad-koster-el-om-maaneden/', ('/hvad-koster-el-om-maaneden/', '/kwh-pris/')),
 (r'(slutopgørelse(?:n)?)', '/skiftetjek/', ('/skiftetjek/', '/flytning-el/')),
 (r'((?:når|hvis) du flytter|ved flytning)', '/flytning-el/', ('/flytning-el/',)),
 (r'(billigst(?:e)? om natten|billigste timer|når strømmen er billigst)', '/hvornaar-er-stroemmen-billigst/', ('/hvornaar-er-stroemmen-billigst/',)),
 (r'(pris(?:en)? pr\. kWh|kWh-pris(?:en)?)', '/kwh-pris/', ('/kwh-pris/',)),
]
UD = ('/privatlivspolitik/', '/kontakt/', '/om-os/', '/redaktionelle-retningslinjer/', '/saadan-tjener-vi-penge/', '/rettelser/', '/presse/', '/prisindeks/', '/guides/', '/blog/')

def rel(fra, til): return os.path.relpath(til.strip('/'), fra.strip('/') or '.') + '/'
def linker(main, fra, til, uden_liste=True):
    m2 = re.sub(r'<div class="bred se-ogsaa">.*?</div>', '', main, flags=re.S) if uden_liste else main
    m2 = re.sub(r'<h2[^>]*>(?:Læs også|Se også|Næste skridt)</h2>\s*<ul>.*?</ul>', '', m2, flags=re.S) if uden_liste else m2
    for h in re.findall(r'<a [^>]*href="([^"#?]+)', m2):
        if h.startswith(('http', 'mailto')): continue
        p = os.path.normpath(os.path.join(fra, h)); p = p if p.endswith('/') else p + '/'
        if p == til: return True
    return False
def fjern_fra_liste(t, fra, til):
    r = re.escape(rel(fra, til))
    def ryd(m):
        blok = re.sub(r'<li><a href="%s">.*?</a></li>' % r, '', m.group(0))
        return '' if '<li>' not in blok else blok
    t = re.sub(r'<div class="bred se-ogsaa"><h2>[^<]*</h2><ul>.*?</ul></div>\n?', ryd, t, flags=re.S)
    t = re.sub(r'\n?<h2>(?:Se også|Næste skridt)</h2><ul>.*?</ul>', ryd, t, flags=re.S)
    return t

log = []; tot = 0
for f in sorted(glob.glob('**/index.html', recursive=True)):
    sti = '/' + os.path.dirname(f) + '/' if os.path.dirname(f) else '/'
    if sti in UD or sti == '/': continue
    t = open(f).read(); a = t.find('<main'); b = t.find('</main>')
    if a < 0: continue
    nye = 0
    # 1) faste sætninger på anmeldelser og opsigelsessider
    m = re.match(r'/elselskaber/([^/]+)/$', sti)
    if m and m.group(1) in NAVN and not linker(t[a:b], sti, '/prisvagt/'):
        k = t.find('</p>', t.find('class="ph-linje"', a))
        if k > 0:
            s = '\n<p>Vil du have besked, hvis %s ændrer tillæg eller abonnement, kan du <a href="../../prisvagt/">sætte en prisvagt op</a>. Den er gratis.</p>' % NAVN[m.group(1)]
            t = t[:k + 4] + s + t[k + 4:]; t = fjern_fra_liste(t, sti, '/prisvagt/'); nye += 1
    m = re.match(r'/opsig/([^/]+)/$', sti)
    if m and m.group(1) in NAVN and not linker(t[a:b], sti, '/skiftetjek/'):
        k = t.find('</ol>', t.find('<ol class="trin"', a))
        if k > 0:
            s = '\n<p>Når skiftet er bestilt, kan du bruge <a href="../../skiftetjek/">skiftetjekket</a> til at holde øje med bekræftelsen, slutopgørelsen og den første regning.</p>'
            t = t[:k + 5] + s + t[k + 5:]; t = fjern_fra_liste(t, sti, '/skiftetjek/'); nye += 1
    # 2) første sted emnet nævnes i et afsnit
    for mønster, mål, spring in REGLER:
        if nye >= 2: break
        if sti in spring or sti.startswith(mål): continue
        a = t.find('<main'); b = t.find('</main>')
        if linker(t[a:b], sti, mål): continue
        for p in re.finditer(r'<p(?: class="[^"]*")?>(.*?)</p>', t[a:b], re.S):
            if re.match(r'<p class="(fodnote|kilde|kd-|fp-|vt-|ph-|baand|tb-|hh-)', p.group(0)): continue
            ind = p.group(1)
            if re.fullmatch(r'\s*<(b|strong)>.*?</\1>\s*', ind, re.S): continue
            dele = re.split(r'(<a\b.*?</a>|<[^>]+>)', ind, flags=re.S)
            for i in range(0, len(dele), 2):
                mm = re.search(r'(?<![\wæøåÆØÅ-])' + mønster + r'(?![\wæøå-])', dele[i])
                if mm:
                    dele[i] = dele[i][:mm.start(1)] + '<a href="%s">%s</a>' % (rel(sti, mål), mm.group(1)) + dele[i][mm.end(1):]
                    ny = ''.join(dele); s0 = a + p.start(1)
                    t = t[:s0] + ny + t[s0 + len(ind):]
                    t = fjern_fra_liste(t, sti, mål); nye += 1
                    log.append((sti, re.sub(r'\s+', ' ', re.sub(r'<(?!/?a)[^>]+>', '', ny))[max(0, mm.start(1) - 70):mm.start(1) + 150]))
                    break
            else: continue
            break
    if nye: open(f, 'w').write(t); tot += nye
print('tekstlinks:', tot)
if '-v' in sys.argv:
    import random; random.seed(3)
    for s, x in random.sample(log, min(22, len(log))): print(s, '::', x)
