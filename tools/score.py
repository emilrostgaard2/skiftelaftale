#!/usr/bin/env python3
"""Regner scoren og dens tre dele ud fra window.SELSKABER i index.html og skriver
window.SCORE og window.SCOREDEL ind på de sider, der viser score. Køres efter hver prisændring.
Metoden står på /saadan-sammenligner-vi/."""
import json, re, os
ROD = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EPSI = {'go-energi': 1, 'ok': 2, 'sef-energi': 3, 'aura': 4, 'energi-fyn': 5, 'bornholms-energi': 6, 'ewii': 7,
        'nrgi': 8, 'andel-energi': 9, 'vindstoed': 10, 'verdo': 11, 'norlys': 12, 'modstroem': 13}
SIDER = ['index.html', 'billigste-elselskab/index.html']

def abo(p, k):
    for mx, a in (p.get('trin') or []):
        if mx is None or k <= mx:
            return a
    return p['abo']

def pris(p, k):
    return p['tillaeg'] * k / 100 + 12 * abo(p, k) + p.get('gebyr', 0) + p.get('gebyr_kwh', 0) * k / 100

def dele(x):
    snit = sum(min(pris(p, k) for p in x['produkter']) for k in (2000, 4000, 8000)) / 3
    pp = 10 if snit <= 150 else max(0, 10 - (snit - 150) / 75)
    t = []
    if x.get('tp'):
        t.append(max(0, min(10, (x['tp'] - 3) * 5)))
    if x['slug'] in EPSI:
        t.append(10 - (EPSI[x['slug']] - 1) * 0.5)
    tt = sum(t) / len(t) if t else None
    v = ((5 if x.get('binding') else 10) + (10 if x.get('bagud') else 6)) / 2
    s = (pp * 60 + tt * 25 + v * 15) / 100 if tt is not None else (pp * 60 + v * 15) / 75
    return pp, tt, v, s

def k(n):
    return ('%.1f' % n).replace('.', ',')

def main():
    src = open(os.path.join(ROD, 'index.html'), encoding='utf-8').read()
    m = re.search(r'window.SELSKABER=(\[.*?\]);', src, re.S)
    D = json.loads(m.group(1))
    sel_js = m.group(0)
    rk = sorted(((x['slug'],) + dele(x) for x in D), key=lambda r: -r[4])
    SC = {r[0]: k(r[4]) for r in rk}
    SD = {r[0]: [k(r[1]), k(r[2]) if r[2] is not None else None, k(r[3])] for r in rk}
    js = 'window.SCORE=' + json.dumps(SC, ensure_ascii=False) + ';window.SCOREDEL=' + json.dumps(SD, ensure_ascii=False) + ';'
    for f in SIDER:
        p = os.path.join(ROD, f)
        s = open(p, encoding='utf-8').read()
        s = re.sub(r'window\.SCOREDEL=\{.*?\};', '', s, flags=re.S)
        if 'window.SCORE=' in s:
            s = re.sub(r'window\.SCORE=\{.*?\};', lambda _: js, s, count=1, flags=re.S)
        else:
            mm = re.search(r'window.SELSKABER=\[.*?\];', s, re.S)
            s = s[:mm.end()] + js + s[mm.end():]
        open(p, 'w', encoding='utf-8').write(s)
    return SC, SD

if __name__ == '__main__':
    SC, SD = main()
    print(len(SC), 'scorer skrevet')
