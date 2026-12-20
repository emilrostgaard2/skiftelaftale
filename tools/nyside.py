#!/usr/bin/env python3
"""Bygger en enkel indholdsside med sitets faste hoved, menu og fod (skal: rettelser/index.html).
Brug: from nyside import byg; byg(slug, title, desc, h1, led, krop_html, krumme, faq=[(q,a)], dato='2026-12-20', laes='3')"""
import json, re, os, html
ROD = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MD = ['januar','februar','marts','april','maj','juni','juli','august','september','oktober','november','december']

def byg(slug, title, desc, h1, led, krop, krumme, faq=None, dato='2026-12-20', laes='3'):
    s = open(os.path.join(ROD, 'rettelser/index.html'), encoding='utf-8').read()
    url = 'https://skiftelaftale.dk/%s/' % slug
    y, m, d = dato.split('-'); synlig = '%d. %s %s' % (int(d), MD[int(m) - 1], y)
    s = s.replace('Rettelser og prisændringer hos elselskaberne', html.escape(title, quote=False))
    gl_desc = re.search(r'<meta name="description" content="([^"]*)"', s).group(1)
    s = s.replace(gl_desc, html.escape(desc))
    s = s.replace('https://skiftelaftale.dk/rettelser/', url)
    s = re.sub(r'<meta property="article:modified_time" content="[^"]*">', '<meta property="article:modified_time" content="%s">' % dato, s)
    # JSON-LD
    mm = re.search(r'<script type="application/ld\+json">(.*?)</script>', s, re.S)
    j = json.loads(mm.group(1)); g = j['@graph']
    for n in g:
        if n.get('@type') == 'WebPage':
            n['name'] = title; n['description'] = desc; n['dateModified'] = dato
        if n.get('@type') == 'BreadcrumbList':
            n['itemListElement'][-1]['name'] = krumme
    g[:] = [n for n in g if n.get('@type') != 'FAQPage']
    if faq:
        g.append({'@type': 'FAQPage', '@id': url + '#faq', 'mainEntity': [
            {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': re.sub('<[^>]+>', '', a)}} for q, a in faq]})
    s = s[:mm.start(1)] + json.dumps(j, ensure_ascii=False) + s[mm.end(1):]
    s = re.sub(r'(<nav class="krumme bred".*?<li aria-current="page">)[^<]*', lambda x: x.group(1) + krumme, s, count=1, flags=re.S)
    a = s.find('<main id="indhold">'); b = s.find('</main>')
    hoved = re.search(r'<div class="bred side-hoved">.*?</div></div></div>', s[a:b], re.S).group(0)
    hoved = re.sub(r'<h1>.*?</h1>', lambda _: '<h1>%s</h1>' % h1, hoved, flags=re.S)
    hoved = re.sub(r'<p class="led">.*?</p>', lambda _: '<p class="led">%s</p>' % led, hoved, flags=re.S)
    hoved = re.sub(r'<time datetime="[^"]*">[^<]*</time>', '<time datetime="%s">%s</time>' % (dato, synlig), hoved)
    hoved = re.sub(r'<span>\d+ min\. læsning</span>', '<span>%s min. læsning</span>' % laes, hoved)
    faqh = ''
    if faq:
        faqh = '<h2 id="faq">Spørgsmål og svar</h2>' + ''.join('<h3>%s</h3><p>%s</p>' % (q, a_) for q, a_ in faq)
    main = '<main id="indhold">\n' + hoved + '\n<div class="bred artikel enkelt" style="padding-top:20px"><div class="prosa">' + krop + faqh + '</div></div>\n'
    s = s[:a] + main + s[b:]
    os.makedirs(os.path.join(ROD, slug), exist_ok=True)
    open(os.path.join(ROD, slug, 'index.html'), 'w', encoding='utf-8').write(s)
    return url
