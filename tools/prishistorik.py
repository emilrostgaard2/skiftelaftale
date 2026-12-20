#!/usr/bin/env python3
"""Prishistorik pr. elselskab.
data/prishistorik.json rummer den billigste aftales årspris ved 4.000 kWh ved hver priskontrol.
Kør:  python3 tools/prishistorik.py 2026-12-20   (lægger dagens tal ind under den dato og bygger siden igen)
      python3 tools/prishistorik.py              (bygger kun siden og linjerne på anmeldelserne)"""
import json, re, os, sys, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nyside import byg, MD
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STI = os.path.join(R, 'data', 'prishistorik.json')

def dk(d):
    y, m, dd = d.split('-'); return '%d. %s %s' % (int(dd), MD[int(m) - 1], y)
def kr(n):
    return ('%d' % n if n < 1000 else '%d.%03d' % (n // 1000, n % 1000)) + ' kr.'
def abo(p, k):
    if p.get('trin'):
        for mx, a in p['trin']:
            if mx is None or k <= mx: return a
    return p['abo']
def pris(p, k=4000):
    return round(p['tillaeg'] * k / 100 + 12 * abo(p, k) + (p.get('gebyr') or 0) + (p.get('gebyr_kwh') or 0) * k / 100)

t = open(os.path.join(R, 'index.html'), encoding='utf-8').read()
D = json.loads(re.search(r'window\.SELSKABER=(\[.*?\]);', t, re.S).group(1))
H = json.load(open(STI, encoding='utf-8'))
if len(sys.argv) > 1:
    d = sys.argv[1]
    if d not in H['kontroller']: H['kontroller'].append(d)
    for s in D:
        b = min(s['produkter'], key=pris)
        H['selskaber'].setdefault(s['slug'], {'navn': s['navn'], 'med_fra': d, 'priser': {}})
        H['selskaber'][s['slug']]['navn'] = s['navn']
        H['selskaber'][s['slug']]['priser'][d] = {'aftale': b['navn'], 'kr': pris(b)}
    json.dump(H, open(STI, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
K = sorted(H['kontroller'])

def linje(slug):
    h = H['selskaber'][slug]; p = h['priser']; ds = [d for d in K if d in p]
    vals = [p[d]['kr'] for d in ds]
    if len(ds) == 1:
        return 'Kom med i sammenligningen %s. Prisen ved 4.000 kWh var %s ved kontrollen %s.' % (dk(h['med_fra']), kr(vals[0]), dk(ds[0]))
    if len(set(vals)) == 1:
        return 'Uændret %s om året ved 4.000 kWh ved alle %d kontroller fra %s til %s.' % (kr(vals[0]), len(ds), dk(ds[0]), dk(ds[-1]))
    return 'Ved 4.000 kWh: ' + ', '.join('%s %s' % (kr(v), dk(d)) for d, v in zip(ds, vals)) + '.'

rk = ''
for s in sorted(D, key=lambda s: s['navn'].lower()):
    h = H['selskaber'][s['slug']]; p = h['priser']
    celler = ''.join('<td data-label="%s" class="tal">%s</td>' % (dk(d), kr(p[d]['kr']) if d in p else 'Ikke med') for d in K)
    ds = [d for d in K if d in p]; f = p[ds[-1]]['kr'] - p[ds[0]]['kr']
    aen = 'Ny' if len(ds) == 1 else ('Uændret' if f == 0 else ('+%d kr.' % f if f > 0 else '%d kr.' % f))
    rk += '<tr id="%s"><th data-label="Elselskab" scope="row"><a href="../elselskaber/%s/">%s</a><br><small>%s</small></th>%s<td data-label="Ændring">%s</td></tr>' % (
        s['slug'], s['slug'], s['navn'], p[ds[-1]]['aftale'], celler, aen)
hoved = ''.join('<th class="tal">%s</th>' % dk(d) for d in K)
uaendret = sum(1 for s in D if len(set(v['kr'] for v in H['selskaber'][s['slug']]['priser'].values())) == 1 and len(H['selskaber'][s['slug']]['priser']) > 1)
flere = sum(1 for s in D if len(H['selskaber'][s['slug']]['priser']) > 1)
krop = ('<p><strong>Det korte svar:</strong> Af de %d selskaber, jeg har fulgt ved mere end én kontrol, har %d præcis samme pris som første gang. '
        'Det er selve spotprisen, der svinger fra time til time. Elselskabernes eget tillæg og abonnement ligger for det meste fast i månedsvis.</p>'
        '<h2 class="ren">Pris ved hver kontrol</h2>'
        '<p>Tallet er den billigste aftale hos selskabet ved 4.000 kWh om året: tillæg, abonnement og faste gebyrer inkl. moms. Spotpris, nettarif og afgifter er ens hos alle og er ikke med.</p>'
        '<div class="tabel-rul"><table class="stak"><caption>Årspris til elselskabet ved 4.000 kWh, billigste aftale</caption><thead><tr><th>Elselskab</th>%s<th>Ændring</th></tr></thead><tbody>%s</tbody></table></div>'
        '<h2>Sådan læser du tabellen</h2>'
        '<p>Jeg aflæser priserne på selskabernes egne sider cirka en gang om måneden. Hver kontrol får en kolonne. »Ikke med« betyder, at selskabet endnu ikke var i min sammenligning på det tidspunkt. '
        'Er et tal ændret, fordi jeg har rettet en fejl hos mig selv, står det i <a href="../rettelser/">rettelser og ændringer</a>. Kampagner til nye kunder er ikke regnet med.</p>'
        '<p>Vil du have besked, når dit selskab ændrer pris, kan du bruge <a href="../prisvagt/">prisvagten</a>. De samlede tal måned for måned står i <a href="../prisindeks/">prisindekset</a>, og den aktuelle rangliste finder du under <a href="../billigste-elselskab/">billigste elselskab</a>.</p>'
        '<p class="kilde-n">Kilde: Elselskabernes egne prissider, aflæst på de viste datoer. Data kan hentes som <a href="../data/prishistorik.json">JSON</a> (CC BY 4.0).</p>'
        ) % (flere, uaendret, hoved, rk)
faq = [('Hvor tit ændrer elselskaberne deres priser?', 'Sjældent. Ved mine kontroller fra %s til %s var prisen uændret hos %d af %d selskaber. Typisk ændres tillæg og abonnement ved årsskifte eller når en kampagne slutter.' % (dk(K[0]), dk(K[-1]), uaendret, flere)),
       ('Hvorfor svinger min elregning så, når prisen er den samme?', 'Fordi langt det meste af regningen er spotpris, nettarif og afgifter. De ændrer sig time for time og efter årstid. Elselskabets eget tillæg og abonnement er kun en lille del.'),
       ('Skal elselskabet varsle en prisstigning?', 'Ja. Væsentlige ændringer til ugunst for dig skal varsles, normalt med tre måneder, og du kan opsige aftalen, inden ændringen træder i kraft.')]
byg('prishistorik', 'Prishistorik: sådan har elselskabernes priser ændret sig', 'Se prisen hos %d elselskaber ved hver af mine kontroller. Billigste aftale ved 4.000 kWh, dato for dato, med kilde.' % len(D),
    'Prishistorik for elselskaberne', 'Her kan du se, hvad den billigste aftale hos hvert selskab har kostet, hver gang jeg har tjekket priserne.', krop, 'Prishistorik', faq, dato=K[-1], laes='3')

# linje på hver anmeldelse
n = 0
for s in D:
    f = os.path.join(R, 'elselskaber', s['slug'], 'index.html')
    if not os.path.exists(f): continue
    x = open(f, encoding='utf-8').read()
    ny = '<p class="ph-linje" id="prishistorik"><strong>Prishistorik:</strong> %s <a href="../../prishistorik/#%s">Se alle kontroller</a></p>' % (linje(s['slug']), s['slug'])
    if 'class="ph-linje"' in x:
        x = re.sub(r'<p class="ph-linje".*?</p>', lambda _: ny, x, count=1, flags=re.S)
    else:
        m = re.search(r'<caption>[^<]*[Ee]laftale[^<]* hos', x)
        if not m: print('mangler anker', s['slug']); continue
        i = x.find('</table></div>', m.start()) + len('</table></div>')
        x = x[:i] + '\n' + ny + x[i:]
    open(f, 'w', encoding='utf-8').write(x); n += 1
print('prishistorik bygget,', n, 'anmeldelser')
