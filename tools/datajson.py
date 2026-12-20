#!/usr/bin/env python3
"""Skriver data/elselskaber.json ud fra window.SELSKABER og window.SCORE i index.html.
Prisvagten læser filen, så den skal køres hver gang en pris bliver rettet."""
import json, re, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
t = open(os.path.join(R, 'index.html'), encoding='utf-8').read()
D = json.loads(re.search(r'window\.SELSKABER=(\[.*?\]);', t, re.S).group(1))
SC = json.loads(re.search(r'window\.SCORE=(\{.*?\});', t, re.S).group(1))
sti = os.path.join(R, 'data', 'elselskaber.json')
e = json.load(open(sti, encoding='utf-8'))
gl = {s['slug']: s for s in e['selskaber']}

def abo(p, k):
    if p.get('trin'):
        for mx, a in p['trin']:
            if mx is None or k <= mx:
                return a
    return p['abo']

def pris(p, k):
    return round(p['tillaeg'] * k / 100 + 12 * abo(p, k) + (p.get('gebyr') or 0) + (p.get('gebyr_kwh') or 0) * k / 100)

ud = []
for s in D:
    g = gl.get(s['slug'], {})
    r = {'navn': s['navn'], 'slug': s['slug'],
         'url': 'https://skiftelaftale.dk/elselskaber/%s/' % s['slug'],
         'hjemmeside': g.get('hjemmeside', ''), 'partner': bool(s.get('partner')),
         'binding_mdr': s.get('binding', 0),
         'betaling': g.get('betaling', 'Bagud' if s.get('bagud') else 'Forud (aconto)'),
         'gebyr_kr_aar': g.get('gebyr_kr_aar', 0), 'aftaler': []}
    for p in s['produkter']:
        a = {'navn': p['navn'], 'tillaeg_oere': p['tillaeg'], 'abo_kr_md': p['abo'],
             'trin': p.get('trin'), 'gebyr_kr_aar': p.get('gebyr') or 0,
             'gebyr_oere_kwh': p.get('gebyr_kwh') or 0,
             'aarspris_2000': pris(p, 2000), 'aarspris_4000': pris(p, 4000),
             'aarspris_8000': pris(p, 8000), 'tjekket': p.get('tjekket', '')}
        if p.get('kilde'):
            a['kilde'] = p['kilde']
        r['aftaler'].append(a)
    if s['slug'] in SC:
        r['score'] = float(str(SC[s['slug']]).replace(',', '.'))
    ud.append(r)
e['selskaber'] = ud
e['tjekket'] = max(a['tjekket'] for s in ud for a in s['aftaler'])
json.dump(e, open(sti, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(ud), 'selskaber skrevet til data/elselskaber.json')
