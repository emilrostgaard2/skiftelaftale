#!/usr/bin/env python3
"""Melder et nyt blogindlæg ind på blogforsiden, i sitemap.xml og i llms.txt.
Brug: python3 tools/nytindlaeg.py <slug> "<overskrift>" "<teaser>" "<linje til llms>" [dato]"""
import sys, os, re
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R)
slug, h, teaser, llm = sys.argv[1:5]; dato = sys.argv[5] if len(sys.argv) > 5 else '2026-12-25'
url = 'https://skiftelaftale.dk/blog/%s/' % slug
t = open('blog/index.html').read()
if '../blog/%s/' % slug not in t:
    a = t.find('<main'); i = t.find('<li><a href="../blog/', a)
    t = t[:i] + '<li><a href="../blog/%s/"><b>%s</b></a><span>%s</span></li>' % (slug, h, teaser) + t[i:]
    j = t.find('{"@type": "BlogPosting"')
    t = t[:j] + '{"@type": "BlogPosting", "headline": "%s", "url": "%s", "datePublished": "%s", "dateModified": "%s", "author": {"@id": "https://skiftelaftale.dk/#forfatter"}}, ' % (h.replace('"', ''), url, dato, dato) + t[j:]
    open('blog/index.html', 'w').write(t)
s = open('sitemap.xml').read()
if url not in s:
    k = s.find('<url><loc>https://skiftelaftale.dk/blog/')
    s = s[:k] + '<url><loc>%s</loc><lastmod>%s</lastmod></url>\n' % (url, dato) + s[k:]
    s = re.sub(r'(skiftelaftale\.dk/blog/</loc><lastmod>)[^<]*', r'\g<1>' + dato, s); open('sitemap.xml', 'w').write(s)
l = open('llms.txt').read()
if url not in l:
    k = l.find('- [', l.find('/blog/') - 200); m = re.search(r'^- \[[^\]]*\]\(https://skiftelaftale\.dk/blog/[^/]+/\)', l, re.M)
    l = l[:m.start()] + '- [%s](%s): %s\n' % (h, url, llm) + l[m.start():]; open('llms.txt', 'w').write(l)
print('meldt ind:', url)
