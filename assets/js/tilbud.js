/* SkiftElaftale.dk – tilbud.js: tilbudsstribe øverst og flydende tilbudsbjælke. Ingen cookies, ingen sporing. */
(function () {
  // Tilbud, vi selv har aflæst hos selskaberne. Udløbne tilbud vises ikke.
  var T = [
    { slug: 'norlys', navn: 'Norlys', logo: 'norlys.webp', kort: '600 kr. i velkomstrabat hos Norlys', knap: 'Få 600 kr. i rabat', vilk: '100 kr. om måneden i 6 måneder. Gælder nye elkunder til 28. december 2026', slut: '2026-12-28' },
    { slug: 'ok', navn: 'OK', logo: 'ok.webp', kort: '500 kr. i velkomstrabat hos OK', knap: 'Få 500 kr. i rabat', vilk: 'Gælder nye elkunder til 16. marts 2027', slut: '2027-03-16' },
    { slug: 'aura', navn: 'AURA', logo: 'aura.png', kort: '500 kr. i velkomstrabat hos AURA', knap: 'Få 500 kr. i rabat', vilk: 'Gælder nye elkunder til 7. januar 2027', slut: '2027-01-07' }
  ];
  var d = new Date(), idag = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  var akt = T.filter(function (t) { return t.slut >= idag; });
  var sti = location.pathname, rod = (document.querySelector('header.top a.logo') || {}).getAttribute ? document.querySelector('header.top a.logo').getAttribute('href') || '' : '';
  // Udløbne tilbud i siden skjules
  [].forEach.call(document.querySelectorAll('[data-slut]'), function (e) { if (e.getAttribute('data-slut') < idag) e.hidden = true; });
  [].forEach.call(document.querySelectorAll('[data-tom-uden-tilbud]'), function (e) { if (!e.querySelector('[data-slut]:not([hidden])')) e.hidden = true; });
  var top = document.querySelector('.tb-top');
  if (!akt.length) { if (top) top.hidden = true; return; }
  // Vælg tilbud: selskabets egne sider viser dets eget tilbud, ellers skifter vi mellem dem
  var valgt = akt.filter(function (t) { return sti.indexOf('/' + t.slug + '/') > -1 || sti.indexOf(t.slug + '-vs-') > -1; })[0];
  if (!valgt) { var n = 0; try { n = (+sessionStorage.getItem('tb-n') || 0); sessionStorage.setItem('tb-n', n + 1); } catch (e) {} valgt = akt[n % akt.length]; }
  if (top && top.getAttribute('data-slug') !== valgt.slug) {
    top.href = rod + 'go/' + valgt.slug + '/'; top.setAttribute('data-slug', valgt.slug);
    top.setAttribute('aria-label', valgt.kort + ' (reklamelink)');
    var b = top.querySelector('b'); if (b) b.textContent = valgt.kort;
  }
  // Flydende bjælke: vises efter lidt læsning, kan lukkes, og kommer ikke igen i samme besøg
  if (/\/(privatlivspolitik|kontakt|saadan-tjener-vi-penge|redaktionelle-retningslinjer|rettelser|404)/.test(sti)) return;
  var lukket = false; try { lukket = sessionStorage.getItem('tb-luk') === '1'; } catch (e) {}
  if (lukket) return;
  var f = document.createElement('aside'); f.className = 'tb-flyd'; f.setAttribute('aria-label', 'Tilbud (annonce)');
  f.innerHTML = '<button type="button" class="tb-luk" aria-label="Luk tilbud">×</button>' +
    '<span class="tb-logo"><img src="' + rod + 'assets/img/logos/' + valgt.logo + '" alt="' + valgt.navn + '" width="84" height="34"></span>' +
    '<span class="tb-tekst"><b>' + valgt.kort + '</b><small>Annonce · ' + valgt.vilk + '</small></span>' +
    '<a class="knap tb-kn" href="' + rod + 'go/' + valgt.slug + '/" rel="sponsored nofollow noopener" target="_blank" data-pos="flyd" aria-label="' + valgt.knap + ' hos ' + valgt.navn + ' (reklamelink)">' + valgt.knap + '</a>';
  document.body.appendChild(f);
  var vist = false, vis = function () { if (vist || lukket) return; vist = true; f.classList.add('vis'); document.body.classList.add('tb-aaben'); };
  var skjul = function () { lukket = true; f.classList.remove('vis'); document.body.classList.remove('tb-aaben'); try { sessionStorage.setItem('tb-luk', '1'); } catch (e) {} setTimeout(function () { f.remove(); }, 300); };
  f.querySelector('.tb-luk').addEventListener('click', skjul);
  f.querySelector('.tb-kn').addEventListener('click', function () { setTimeout(skjul, 400); });
  var andel = /\/(opsig|blog|guides|elforbrug|elafgift|nettarif)\//.test(sti) ? 0.6 : 0.4;
  window.addEventListener('scroll', function () { var max = document.documentElement.scrollHeight - innerHeight; if (max > 0 && window.scrollY / max > andel) vis(); }, { passive: true });
})();
