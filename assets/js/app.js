/* SkiftElaftale.dk – app.js (ingen afhængigheder, ingen cookies, ingen tracking) */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var kr = function (n) { return Math.round(n).toLocaleString('da-DK') + ' kr.'; };
  var krf = function (n) { return (Math.round(n) / 100).toLocaleString('da-DK', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var ore = function (n) { return (Math.round(n * 10) / 10).toLocaleString('da-DK', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); };

  var fmt = function (n, d) { return Number.isInteger(n) ? String(n) : n.toLocaleString('da-DK', { minimumFractionDigits: d, maximumFractionDigits: d }); };

  /* ---------- Menu ---------- */
  var mk = $('.menu-knap'), menu = $('.menu');
  if (mk && menu) mk.addEventListener('click', function () {
    var a = menu.classList.toggle('aaben'); mk.setAttribute('aria-expanded', a ? 'true' : 'false');
  });

  /* ---------- Maskot: tryk på Stikke -> lyset tænder, og vi ruller ned til beregneren ---------- */
  $$('.stikke[data-vip]').forEach(function (s) {
    var rolig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var tryk = function () {
      var varTaendt = s.classList.contains('taendt');
      s.classList.add('taendt');
      var maal = document.getElementById('beregner');
      if (!maal) return;
      setTimeout(function () {
        maal.scrollIntoView({ behavior: rolig ? 'auto' : 'smooth', block: 'start' });
        var sl = document.getElementById('forbrug'); if (sl) setTimeout(function () { sl.focus({ preventScroll: true }); }, 700);
      }, varTaendt ? 0 : 650);
    };
    s.addEventListener('mousedown', function (e) { e.preventDefault(); }); // ingen fokusramme ved museklik
    s.addEventListener('click', tryk);
    s.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tryk(); } });
  });

  /* ---------- Beregner ---------- */
  var data = window.SELSKABER || [];
  // Abonnement kan have trin efter forbrug, fx 18 kr. op til 5.000 kWh og 38 kr. derover
  function aboVed(p, kwh) {
    if (p.trin) for (var i = 0; i < p.trin.length; i++) { if (p.trin[i][0] == null || kwh <= p.trin[i][0]) return p.trin[i][1]; }
    return p.abo;
  }
  function billigst(s, kwh) {
    var bedst = null;
    s.produkter.forEach(function (p) {
      var aar = p.tillaeg * kwh / 100 + aboVed(p, kwh) * 12 + (p.gebyr || 0) + (p.gebyr_kwh || 0) * kwh / 100;
      if (!bedst || aar < bedst.aar) bedst = { p: p, aar: aar };
    });
    return bedst;
  }
  function rangliste(kwh) {
    return data.map(function (s) { var b = billigst(s, kwh); return { s: s, p: b.p, aar: b.aar }; })
      .sort(function (a, b) { return a.aar - b.aar || a.s.navn.localeCompare(b.s.navn, 'da'); });
  }
  // Brugerens nuværende aftale huskes lokalt i browseren (ingen cookies, intet sendes videre)
  var mit = null; try { mit = JSON.parse(localStorage.getItem('mit-el')); } catch (e) {}
  var gemMit = function () { try { localStorage.setItem('mit-el', JSON.stringify(mit)); } catch (e) {} };
  var erMin = function (x) { return mit && mit.slug === x.s.slug; };
  var knapTekst = function (x, kwh) {
    if (!mit || mit.t == null || erMin(x)) return 'Se aftalen';
    var spar = mit.t * kwh / 100 + mit.a * 12 - x.aar;
    return spar >= 50 ? 'Spar ' + kr(spar) : 'Se aftalen';
  };
  var ber = $('#beregner');
  if (ber && data.length) {
    var slider = $('#forbrug'), tal = $('#forbrug-tal'), ul = $('#resultat'), spar = $('#spar-tekst');
    var rod = ber.getAttribute('data-rod') || '';
    var sortMode = 'partner';
    var tegn = function () {
      var kwh = +slider.value, rp = rangliste(kwh);
      var r = sortMode === 'pris' ? rp : rp.filter(function (x) { return x.s.partner; }).concat(rp.filter(function (x) { return !x.s.partner; }));
      var forsteIkke = sortMode === 'pris' ? -1 : r.findIndex(function (x) { return !x.s.partner; });
      tal.textContent = kwh.toLocaleString('da-DK');
      slider.setAttribute('aria-valuetext', kwh + ' kWh om året');
      ul.innerHTML = r.map(function (x, i) {
        return (i === forsteIkke ? '<li class="skille">Øvrige selskaber, som vi ikke samarbejder med</li>' : '') + '<li' + (erMin(x) ? ' class="min"' : '') + '><span class="nr">' + (i + 1) + '</span>' +
          (x.s.logo ? '<img src="' + rod + 'assets/img/logos/' + x.s.logo + '" alt="' + x.s.navn + ' logo" width="92" height="30" loading="lazy">' : '<span class="tekstlogo" aria-hidden="true">' + x.s.navn + '</span>') +
          '<span class="navn"><a href="' + rod + 'elselskaber/' + x.s.slug + '/">' + x.s.navn + '</a>' + (erMin(x) ? ' <span class="maerke gul">Din aftale i dag</span>' : '') + '<small>' + x.p.navn + ': ' + fmt(x.p.tillaeg, 1) + ' øre/kWh + ' + fmt(aboVed(x.p, kwh), 2) + ' kr./md.</small></span>' +
          '<span class="pris tal">' + kr(x.aar) + '<small>pr. år til elselskabet</small></span>' +
          (x.s.partner === false
            ? '<span class="rcta"><a class="knap neutral" href="' + x.s.web + '" rel="nofollow noopener" target="_blank" data-pos="beregner" aria-label="Se hos selskabet: ' + x.s.navn + '">Se hos selskabet</a></span></li>'
            : '<span class="rcta"><a class="knap" href="' + rod + 'go/' + x.s.slug + '/" rel="sponsored nofollow noopener" target="_blank" data-pos="beregner" aria-label="Se aftalen hos ' + x.s.navn + ' (reklamelink)">' + knapTekst(x, kwh) + '</a><span class="annonce">Reklamelink</span></span></li>');
      }).join('');
      var forskel = rp[rp.length - 1].aar - rp[0].aar;
      if (spar) spar.innerHTML = 'Ved <b>' + kwh.toLocaleString('da-DK') + ' kWh</b> er der <b>' + kr(forskel) + '</b> om året til forskel på den billigste og den dyreste aftale i vores sammenligning.';
      $$('.typer button', ber).forEach(function (b) { b.setAttribute('aria-pressed', (+b.dataset.kwh === kwh) ? 'true' : 'false'); });
    };
    if (mit && mit.kwh) slider.value = Math.min(15000, Math.max(1000, mit.kwh));
    slider.addEventListener('input', function () { mit = mit || {}; mit.kwh = +slider.value; gemMit(); tegn(); });
    document.addEventListener('mit-el', function () { if (mit && mit.kwh) slider.value = Math.min(15000, Math.max(1000, mit.kwh)); tegn(); });
    $$('.sortvalg button', ber).forEach(function (b) { b.addEventListener('click', function () {
      sortMode = b.dataset.sort; ber.classList.toggle('pris', sortMode === 'pris'); $$('.sortvalg button', ber).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); tegn(); }); });
    $$('.typer button', ber).forEach(function (b) { b.addEventListener('click', function () { slider.value = b.dataset.kwh; tegn(); }); });
    tegn();
  }


  /* ---------- Husstandsvalg til top 3 ---------- */
  $$('.husvalg').forEach(function (g) {
    var kn = $$('button', g);
    kn.forEach(function (b) { b.addEventListener('click', function () {
      kn.forEach(function (x) { var on = x === b; x.setAttribute('aria-pressed', on ? 'true' : 'false'); var p = document.getElementById(x.dataset.panel); if (p) p.hidden = !on; });
    }); });
  });

  /* ---------- Indholdsliste: lukket på mobil ---------- */
  if (window.innerWidth < 820) $$('details.toc').forEach(function (d) { d.removeAttribute('open'); });

  /* ---------- Sortering på rangtabeller: partnere først eller kun pris ---------- */
  $$('.rang-blok').forEach(function (blok) {
    var kn = $$('.sortvalg button', blok), tb = $('tbody', blok); if (!kn.length || !tb) return;
    var rows = $$('tr[data-pris]', tb), skil = $('tr.skille:not(.partnere)', tb), phd = $('tr.skille.partnere', tb), orig = rows.slice();
    var minR = rows.reduce(function (m, r) { return !m || +r.dataset.pris < +m.dataset.pris ? r : m; }, null);
    kn.forEach(function (b) { b.addEventListener('click', function () {
      kn.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      var liste = b.dataset.sort === 'pris' ? rows.slice().sort(function (a, c) { return +a.dataset.pris - +c.dataset.pris; }) : orig;
      liste.forEach(function (r, i) { if (skil && b.dataset.sort !== 'pris' && r.dataset.partner === '0' && (i === 0 || liste[i - 1].dataset.partner === '1')) tb.appendChild(skil); tb.appendChild(r); var nr = $('.nr', r); if (nr) nr.textContent = i + 1; r.classList.toggle('vinder', r === minR); });
      if (skil) skil.hidden = b.dataset.sort === 'pris';
      if (phd) { phd.hidden = b.dataset.sort === 'pris'; tb.insertBefore(phd, tb.firstChild); }
      blok.classList.toggle('pris', b.dataset.sort === 'pris');
      var mn = $('.mnote', blok); if (mn) mn.hidden = b.dataset.sort === 'pris';
    }); });
  });

  /* ---------- Filtre på rangtabeller ---------- */
  $$('.rang-blok').forEach(function (blok) {
    var knapper = $$('.filtre button', blok), rk = $$('tbody tr', blok);
    if (!knapper.length) return;
    var test = { binding: function (r) { return r.dataset.binding === '0'; }, bagud: function (r) { return r.dataset.bagud === '1'; },
      abo: function (r) { return +r.dataset.abo === 0; }, tillaeg: function (r) { return +r.dataset.tillaeg === 0; } };
    knapper.forEach(function (b) { b.addEventListener('click', function () {
      b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
      var aktive = knapper.filter(function (k) { return k.getAttribute('aria-pressed') === 'true'; }).map(function (k) { return k.dataset.f; });
      var synlige = 0;
      rk.forEach(function (r) { if (r.classList.contains('tom-raekke')) return; var ok = aktive.every(function (f) { return test[f](r); }); r.hidden = !ok; if (ok) synlige++; });
      var tom = $('.tom-raekke', blok);
      if (!synlige && !tom) { tom = document.createElement('tr'); tom.className = 'tom-raekke'; tom.innerHTML = '<td colspan="7">Ingen aftaler opfylder alle de valgte filtre. Slå et filter fra.</td>'; $('tbody', blok).appendChild(tom); }
      if (tom) tom.hidden = synlige > 0;
    }); });
  });

  /* ---------- Ny prisliste: sortér ved tryk på kolonneoverskrift ---------- */
  $$('.rt2').forEach(function (blok) {
    var tb = $('tbody', blok), ths = $$('thead th[aria-sort]', blok); if (!tb || !ths.length) return;
    var rows = $$('tr[data-pris]', tb), orig = rows.slice();
    var skiller = $$('tr.skille', tb);
    ths.forEach(function (th) {
      var b = $('button', th);
      b.addEventListener('click', function () {
        var k = b.dataset.k, cur = th.getAttribute('aria-sort'), dir = k === 'tp' ? (cur === 'descending' ? 1 : -1) : (cur === 'ascending' ? -1 : 1);
        ths.forEach(function (x) { x.setAttribute('aria-sort', 'none'); });
        th.setAttribute('aria-sort', dir === 1 ? 'ascending' : 'descending');
        var liste = rows.slice().sort(function (a, c) { return dir * ((+a.dataset[k]) - (+c.dataset[k])) || (+a.dataset.pris - +c.dataset.pris); });
        skiller.forEach(function (s) { s.hidden = true; });
        liste.forEach(function (r, i) { tb.appendChild(r); var nr = $('.nr', r); if (nr) nr.textContent = i + 1; });
        blok.classList.add('pris');
        $$('.sortvalg button', blok).forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        var mn = $('.mnote', blok); if (mn) mn.hidden = true;
      });
    });
    $$('.sortvalg button', blok).forEach(function (b) { b.addEventListener('click', function () { ths.forEach(function (x) { x.setAttribute('aria-sort', 'none'); }); }); });
  });

  /* ---------- Guide: ét spørgsmål ad gangen (selskab → bolig → resultat) ---------- */
  var gd = $('#sparberegner');
  if (gd && data.length && $('#g-res') && gd.classList.contains('g3')) {
    var grod = gd.getAttribute('data-rod') || '', gres = $('#g-res'), gsel = $('#g-selskab'), gkwh = $('#g-kwh');
    var gSlug = null, gKwh = 4000, gStep = 1;
    var dkTal = function (n, d) { return (+n).toLocaleString('da-DK', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
    var logo = function (s, w, h) { return s.logo ? '<img src="' + grod + 'assets/img/logos/' + s.logo + '" alt="' + s.navn + ' logo" width="' + w + '" height="' + h + '">' : '<span class="tekstlogo" aria-hidden="true">' + s.navn + '</span>'; };
    var goLink = function (s, tekst, kl, pos) { return '<a class="' + kl + '" href="' + grod + 'go/' + s.slug + '/" rel="sponsored nofollow noopener" target="_blank" data-pos="' + pos + '" aria-label="' + tekst.replace(' →', '') + ' (reklamelink)">' + tekst + '</a>'; };
    var tpTxt = function (s) { return s.tp ? '<span class="g3-tp"><span class="stj" aria-hidden="true">★</span> ' + dkTal(s.tp, 1) + ' på Trustpilot' + (s.tpn ? ' (' + dkTal(s.tpn) + ' anmeldelser)' : '') + '</span>' : '<span class="g3-tp">Ny på Trustpilot</span>'; };
    var husNavn = function (kwh) { var b = $('.g3-tiles.hus button[data-kwh="' + kwh + '"]', gd); return b ? b.firstChild.textContent : dkTal(kwh) + ' kWh'; };
    var selNavn = function () { if (gSlug === 'andet') return 'dit nuværende selskab'; var s = data.filter(function (x) { return x.slug === gSlug; })[0]; return s ? s.navn : ''; };
    var raekke = function (x, nu, din) {
      if (din) return '<div class="g3-r din"><span class="g3-din">Din aftale</span><span class="g3-rn"><b>' + (x ? x.s.navn : 'Dit nuværende selskab') + '</b><small>Det betaler du i dag</small></span><span class="g3-rp"><b>' + kr(x ? x.aar : nu) + '</b><small>om året</small></span><span class="g3-rk"></span></div>';
      var m = (nu !== null && nu - x.aar >= 1) ? '<small class="g3-minus">−' + kr(nu - x.aar).replace(' kr.', '') + ' kr./år</small>' : '<small>om året</small>';
      return '<div class="g3-r">' + logo(x.s, 100, 32) + '<span class="g3-rn"><b>' + x.s.navn + '</b><small>' + x.p.navn + ' · ' + (x.s.tp ? '★ ' + dkTal(x.s.tp, 1) : 'Ny på Trustpilot') + '</small></span><span class="g3-rp"><b>' + kr(x.aar) + '</b>' + m + '</span><span class="g3-rk">' + goLink(x.s, 'Se aftalen', 'knap lille stille', 'guide-liste') + '<span class="annonce">Annonce</span></span></div>';
    };
    var regn = function () {
      var kwh = Math.max(500, +gKwh || 4000), rp = rangliste(kwh), par = rp.filter(function (x) { return x.s.partner; }), b0 = rp[0], kwhT = dkTal(kwh);
      var nu = null, mig = null;
      if (gSlug === 'andet') nu = (+$('#g-til').value || 0) * kwh / 100 + (+$('#g-abo').value || 0) * 12;
      else if (gSlug) { mig = rp.filter(function (x) { return x.s.slug === gSlug; })[0]; if (mig) nu = mig.aar; }
      var andre = par.filter(function (x) { return x.s.slug !== gSlug; }), bp = andre[0], spar = (nu !== null && bp) ? nu - bp.aar : null, h = '';
      if (spar !== null && spar >= 25) h += '<div class="g3-banner"><span class="g3-b1">Du betaler ca. ' + kr(nu) + ' om året til ' + selNavn() + '. Ved at skifte kan du spare</span><b class="g3-b2">' + kr(spar) + ' om året</b><span class="g3-b3">Det svarer til ' + kr(spar / 12) + ' om måneden, bare ved at skifte selskab.</span></div>';
      else if (spar !== null) h += '<div class="g3-banner ok"><span class="g3-b1">Godt valg</span><b class="g3-b2">Din aftale er blandt de billigste</b><span class="g3-b3">Du betaler ca. ' + kr(nu) + ' om året til ' + selNavn() + ' ved ' + kwhT + ' kWh. Det betaler sig næppe at skifte.</span></div>';
      else if (bp) h += '<div class="g3-banner"><span class="g3-b1">Billigste aftale via os ved ' + kwhT + ' kWh</span><b class="g3-b2">' + kr(bp.aar) + ' om året</b><span class="g3-b3">Det svarer til ' + kr(bp.aar / 12) + ' om måneden til elselskabet.</span></div>';
      var visBedst = bp && !(spar !== null && spar < 25);
      if (visBedst) {
        var s = bp.s, p = bp.p, abo = aboVed(p, kwh);
        h += '<div class="g3-bedst"><div class="g3-tags"><span class="g3-tag">' + (spar !== null ? 'Bedst til dig' : 'Bedst via os') + '</span><span class="g3-ann">Annonce</span></div><div class="g3-bg">' + logo(s, 140, 44) + '<div><p class="g3-navn"><b>' + s.navn + '</b> <span>· ' + p.navn + '</span></p>' + tpTxt(s) +
          '<ul class="g3-fakta"><li>' + (s.binding ? 'Op til ' + s.binding + ' mdr. binding' : 'Ingen binding') + '</li><li>' + fmt(p.tillaeg, 1) + ' øre i tillæg pr. kWh</li><li>' + fmt(abo, 2) + ' kr. om måneden</li><li>Betaling ' + (s.bagud ? 'bagud' : 'forud') + '</li></ul></div>' +
          '<div class="g3-pris"><span>Din pris til selskabet</span><b>' + kr(bp.aar) + '/år</b>' + goLink(s, 'Skift til ' + s.navn + ' →', 'knap stor fuld', 'guide') + '</div></div>' +
          '<p class="g3-saadan"><b>Sådan foregår det:</b><span>1. Udfyld navn og adresse (ca. 5 min.)</span><span>2. Bekræft med MitID</span><span>3. ' + s.navn + ' opsiger ' + (gSlug && gSlug !== 'andet' ? selNavn() : 'din gamle aftale') + (gSlug && gSlug !== 'andet' ? ' for dig' : '') + '</span></p></div>';
      }
      var liste = andre.slice(visBedst ? 1 : 0, (visBedst ? 1 : 0) + (nu !== null ? 2 : 2)).map(function (x) { return raekke(x, nu); }).join('');
      if (nu !== null) liste += raekke(mig, nu, true);
      h += '<p class="g3-h">' + (visBedst ? 'Andre gode aftaler' : 'Billigste aftaler via os') + '</p><div class="g3-liste">' + liste + '</div>';
      if (!b0.s.partner && b0.s.slug !== gSlug && (nu === null || nu - b0.aar >= 25)) h += '<p class="mnote">Billigst i hele markedet ved ' + kwhT + ' kWh er <a href="' + grod + 'elselskaber/' + b0.s.slug + '/">' + b0.s.navn + '</a> med ' + kr(b0.aar) + ' om året. Vi samarbejder ikke med ' + b0.s.navn + ', så selskabet står under vores partnere.</p>';
      h += '<p class="g3-fod">Priserne er det, du betaler til elselskabet ved ' + kwhT + ' kWh om året, inkl. moms og gebyrer. Selve strømmen, nettarif og afgifter er ens hos alle.</p><a class="knap stille fuld g3-alle" href="' + grod + 'billigste-elselskab/">Se alle ' + rp.length + ' elselskaber</a>';
      gres.innerHTML = h;
      // mobil-bjælke: vis den konkrete besparelse
      var mc = $('.mobil-cta');
      if (mc && visBedst) { mc.classList.add('partner'); mc.innerHTML = '<span>' + (spar !== null && spar >= 25 ? '<b>Spar ' + kr(spar) + '/år</b>' : '<b>' + kr(bp.aar) + '/år</b>') + '<small>' + bp.s.navn + ' · Annonce</small></span>' + goLink(bp.s, 'Skift nu →', 'knap lille', 'mobil-cta'); }
      mit = mit || {}; mit.kwh = kwh; mit.gslug = gSlug; mit.gdone = 1; gemMit(); document.dispatchEvent(new Event('mit-el'));
    };
    var visStep = function (n, rul) {
      gStep = n;
      $$('.g3-step', gd).forEach(function (st) { st.classList.toggle('aktiv', +st.dataset.step === n); });
      $('#g-trin').textContent = n < 3 ? 'Trin ' + n + ' af 3' : 'Dit resultat';
      $('#g-hint').textContent = n === 1 ? 'Tager ca. 30 sekunder' : n === 2 ? 'Næsten færdig' : '';
      $('#g-bar').style.width = (n === 1 ? 33 : n === 2 ? 66 : 100) + '%';
      var sv = $('#g-svar');
      if (n === 1) sv.hidden = true;
      else {
        sv.hidden = false;
        sv.innerHTML = n === 2 ? '✓ ' + (gSlug ? 'Du får strøm fra <b>' + selNavn() + '</b>' : 'Du ved ikke, hvem du har') + ' <button type="button" data-til="1">Ret</button>'
          : 'Dine svar: <b>' + (gSlug ? selNavn() : 'Ved ikke') + ' · ' + husNavn(gKwh) + ' · ' + dkTal(gKwh) + ' kWh</b> <button type="button" data-til="1">✎ Ret svar</button>';
      }
      var topS = $$('.g3-tiles:not(.hus) .g3-t', gd).map(function (b) { return b.dataset.slug; });
      $$('.g3-tiles:not(.hus) .g3-t', gd).forEach(function (b) { b.setAttribute('aria-pressed', (gStep > 1 && gSlug !== null && (b.dataset.slug === gSlug || (b.dataset.slug === 'vis-alle' && topS.indexOf(gSlug) < 0))) ? 'true' : 'false'); });
      $$('.g3-tiles.hus .g3-t', gd).forEach(function (b) { b.setAttribute('aria-pressed', gStep === 3 && +b.dataset.kwh === gKwh ? 'true' : 'false'); });
      if (rul) { var t = gd.getBoundingClientRect().top; if (t < 0 || t > window.innerHeight * .5) gd.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      var f = $('.g3-step.aktiv button, .g3-step.aktiv a', gd); if (rul && f && n < 3) f.focus({ preventScroll: true });
    };
    gd.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'); if (!b || !gd.contains(b)) return;
      if (b.dataset.til) { visStep(+b.dataset.til, true); return; }
      if (b.dataset.slug !== undefined) {
        if (b.dataset.slug === 'vis-alle') { $('#g-andet-felt').hidden = false; gsel.focus(); return; }
        gSlug = b.dataset.slug; $('#g-andet-felt').hidden = true; visStep(2, true); return;
      }
      if (b.dataset.kwh) { gKwh = +b.dataset.kwh; if (gkwh) gkwh.value = gKwh; regn(); visStep(3, true); return; }
      if (b.id === 'g-kwh-ok') { gKwh = Math.max(500, +gkwh.value || 4000); regn(); visStep(3, true); return; }
      if (b.id === 'g-andet-ok') { gSlug = 'andet'; visStep(2, true); }
    });
    gsel.addEventListener('change', function () {
      var v = gsel.value; $('#g-andet').hidden = v !== 'andet';
      if (v && v !== 'andet') { gSlug = v; visStep(2, true); }
    });
    var fra = (location.search.match(/[?&]fra=([a-z0-9-]+)/) || [])[1];
    if (fra && data.some(function (x) { return x.slug === fra; })) { gSlug = fra; if (mit && mit.kwh) gKwh = mit.kwh; visStep(2, false); }
    else if (mit && mit.gdone && mit.kwh) { gSlug = mit.gslug === undefined ? '' : mit.gslug; if (gSlug && gSlug !== 'andet' && !data.some(function (x) { return x.slug === gSlug; })) gSlug = ''; if (gSlug === 'andet') gSlug = ''; gKwh = mit.kwh; regn(); visStep(3, false); }
    else visStep(1, false);
    // skjul mobil-bjælken, mens guiden er på skærmen
    var mcta = $('.mobil-cta');
    if (mcta && 'IntersectionObserver' in window) new IntersectionObserver(function (e) { mcta.classList.toggle('skjul', e[0].isIntersecting && gStep < 3); }).observe(gd);
  }

  /* ---------- Live elpriser ---------- */
  var live = $('#live');
  if (live) {
    var omr = 'DK1';
    try { omr = localStorage.getItem('omraade') || 'DK1'; } catch (e) {}
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var dagStr = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };

    // fetch med timeout, så en kilde der hænger ikke blokerer fallback
    function hentJson(url) {
      var c = ('AbortController' in window) ? new AbortController() : null;
      var t = setTimeout(function () { if (c) c.abort(); }, 15000);
      return fetch(url, c ? { signal: c.signal } : {}).then(function (r) { clearTimeout(t); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
    }
    // Primær kilde: Energi Data Service (Energinet). Priser i DKK/MWh ekskl. moms.
    function hentEnerginet(omraade) {
      var i = new Date(), im = new Date(i.getTime() + 2 * 864e5);
      var url = 'https://api.energidataservice.dk/dataset/DayAheadPrices?start=' + dagStr(i) + 'T00:00&end=' + dagStr(im) + 'T00:00' +
        '&filter=' + encodeURIComponent(JSON.stringify({ PriceArea: [omraade] })) + '&sort=TimeDK%20asc&limit=400';
      return hentJson(url).then(function (j) {
        var rk = (j.records || []).map(function (x) {
          var t = x.TimeDK || x.HourDK, p = x.DayAheadPriceDKK != null ? x.DayAheadPriceDKK : x.SpotPriceDKK;
          return { t: new Date(t), kr: p / 1000 };
        }).filter(function (x) { return !isNaN(x.t) && isFinite(x.kr); });
        if (!rk.length) throw new Error('Tomt svar');
        return { kilde: 'Energi Data Service (Energinet)', raekker: rk };
      });
    }
    // Reservekilde, hvis Energinet ikke svarer: vores egen daglige kopi af de samme tal fra Energi Data Service.
    // Filen skrives af tools/snapshot.py ved hver udgivelse. Priser i DKK/kWh ekskl. moms.
    function hentReserve(omraade, direkte) {
      var d = new Date();
      // direkte: frisk fra vores server (gemmes 10 minutter). Ellers filen fra seneste udgivelse.
      var adr = direkte ? '/data/spot.php?t=' + dagStr(d) + '-' + pad(d.getHours()) + Math.floor(d.getMinutes() / 10)
                        : '/data/spotpriser.json?d=' + dagStr(d) + '-' + pad(d.getHours());
      return hentJson(adr).then(function (j) {
        var idag = dagStr(d);
        var rk = ((j && j[omraade]) || []).map(function (x) { return { t: new Date(x[0]), kr: x[1] }; })
          .filter(function (x) { return !isNaN(x.t) && isFinite(x.kr); });
        if (!rk.length) throw new Error('Tom kopi');
        var kilde = direkte ? 'Energi Data Service (Energinet), hentet ' + (j.hentet || 'i dag') : 'Energi Data Service (Energinet), vores kopi fra ' + (j.hentet || 'i dag');
        var nye = rk.filter(function (x) { return dagStr(x.t) >= idag; });
        if (nye.some(function (x) { return dagStr(x.t) === idag; })) return { kilde: kilde, raekker: nye };
        if (direkte) throw new Error('Ingen priser for i dag');
        // Kopien har ikke dagens tal: vis den seneste dag, vi har, og sig det tydeligt
        var sidsteDag = rk.map(function (x) { return dagStr(x.t); }).sort().pop();
        return { kilde: kilde, raekker: rk.filter(function (x) { return dagStr(x.t) === sidsteDag; }), gammel: sidsteDag };
      });
    }
    // Lokal kopi af seneste svar, så siden aldrig står tom, hvis begge kilder driller
    function gem(o, res) { try { localStorage.setItem('elpris-' + o, JSON.stringify({ d: dagStr(new Date()), k: res.kilde, r: res.raekker.map(function (x) { return [x.t.getTime(), x.kr]; }) })); } catch (e) {} }
    function laes(o) { try { var c = JSON.parse(localStorage.getItem('elpris-' + o)); if (c && c.d === dagStr(new Date())) return { kilde: c.k + ' (gemt kopi)', raekker: c.r.map(function (x) { return { t: new Date(x[0]), kr: x[1] }; }) }; } catch (e) {} return null; }
    var vent = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

    // Saml kvarterspriser til timegennemsnit, og læg moms på
    function tilTimer(raekker) {
      var m = {};
      raekker.forEach(function (x) {
        var k = dagStr(x.t) + ' ' + pad(x.t.getHours());
        (m[k] = m[k] || { t: new Date(x.t.getFullYear(), x.t.getMonth(), x.t.getDate(), x.t.getHours()), sum: 0, n: 0 });
        m[k].sum += x.kr; m[k].n++;
      });
      return Object.keys(m).sort().map(function (k) { return { t: m[k].t, ore: m[k].sum / m[k].n * 100 * 1.25 }; });
    }
    var visDag = live.getAttribute('data-start') === 'imorgen' ? 'imorgen' : 'idag', sidste = null;
    function vis(res) {
      sidste = res;
      var timer = tilTimer(res.raekker), nu = new Date(), idag = res.gammel || dagStr(nu);
      var UG = ['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'], MDN = ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december'];
      var note = $('#pris-note'), grafEl = $('#graf');
      if (res.gammel) {
        var gd = new Date(res.gammel + 'T12:00:00');
        if (!note && grafEl && grafEl.parentNode) { note = document.createElement('p'); note.id = 'pris-note'; note.className = 'pris-note'; note.setAttribute('role', 'status'); grafEl.parentNode.insertBefore(note, grafEl); }
        if (note) { note.hidden = false; note.textContent = 'Vi kan ikke hente dagens priser lige nu. Du ser priserne for ' + UG[gd.getDay()] + ' ' + gd.getDate() + '. ' + MDN[gd.getMonth()] + '. Prøv at genindlæse siden om lidt.'; }
      } else if (note) note.hidden = true;
      var nuTekst = $('.felt.nu > span');
      if (nuTekst) nuTekst.textContent = res.gammel ? 'pr. kWh kl. ' + pad(nu.getHours()) + '–' + pad((nu.getHours() + 1) % 24) + ' den dag' : 'pr. kWh lige nu';
      var dagIdag = timer.filter(function (x) { return dagStr(x.t) === idag; });
      var dagImorgen = timer.filter(function (x) { return dagStr(x.t) > idag; }).slice(0, 25);
      var harImorgen = dagImorgen.length >= 20;
      var bm = $('#dag-imorgen'); if (bm) { bm.disabled = !harImorgen; bm.title = harImorgen ? '' : 'Offentliggøres ca. kl. 13'; }
      if (visDag === 'imorgen' && !harImorgen) visDag = 'idag';
      $$('.dagvalg button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.d === visDag ? 'true' : 'false'); });
      var erIdag = visDag === 'idag';
      var dag = erIdag ? dagIdag : dagImorgen;
      if (!dag.length) dag = timer.slice(0, 24);
      var v = dag.map(function (x) { return x.ore; });
      var min = Math.min.apply(0, v), max = Math.max.apply(0, v), snit = v.reduce(function (a, b) { return a + b; }, 0) / v.length;
      var nuT = dag.filter(function (x) { return x.t.getHours() === nu.getHours(); })[0] || dag[0];
      var minT = dag[v.indexOf(min)], maxT = dag[v.indexOf(max)];
      var saet = function (id, val) { var e = $(id); if (e) e.textContent = val; };
      saet('#pris-nu', krf(nuT.ore)); saet('#pris-snit', krf(snit));
      saet('#pris-min', krf(min)); saet('#pris-max', krf(max));
      saet('#tid-min', 'kl. ' + pad(minT.t.getHours()) + '–' + pad((minT.t.getHours() + 1) % 24));
      saet('#tid-max', 'kl. ' + pad(maxT.t.getHours()) + '–' + pad((maxT.t.getHours() + 1) % 24));
      var graf = $('#graf');
      if (graf) {
        var top = Math.max(max, 1), bund = Math.min(min, 0), span = top - bund || 1;
        var lavG = min + (max - min) * 0.33, hojG = min + (max - min) * 0.72;
        graf.innerHTML = dag.map(function (x, i) {
          var h = Math.max(3, (x.ore - bund) / span * 100);
          var kl = x.ore <= lavG ? ' lav' : (x.ore >= hojG ? ' hoj' : '');
          if (erIdag && !res.gammel && x.t.getHours() === nu.getHours()) kl += ' nu';
          return '<div class="s' + kl + '" tabindex="0" style="height:' + h.toFixed(1) + '%;animation-delay:' + (i * 18) + 'ms" data-t="kl. ' + pad(x.t.getHours()) + ': ' + krf(x.ore) + ' kr."></div>';
        }).join('');
        graf.setAttribute('aria-label', 'Spotpris time for time i dag i ' + omr + '. Lavest ' + krf(min) + ' kr., højest ' + krf(max) + ' kr. pr. kWh inkl. moms.');
      }
      var imorgen = timer.filter(function (x) { return dagStr(x.t) > idag; });
      var im = $('#imorgen');
      if (im) im.textContent = imorgen.length >= 20
        ? 'I morgen ligger gennemsnittet på ' + krf(imorgen.reduce(function (a, b) { return a + b.ore; }, 0) / imorgen.length) + ' kr./kWh inkl. moms.'
        : 'Morgendagens priser offentliggøres normalt omkring kl. 13.';
      // Tabel time for time
      var tb = $('#timetabel');
      if (tb) {
        var cap = $('#tt-cap'); if (cap) cap.textContent = 'Spotpris time for time ' + (erIdag ? 'i dag' : 'i morgen') + ', ' + (omr === 'DK1' ? 'Vestdanmark (DK1)' : 'Østdanmark (DK2)');
        tb.innerHTML = dag.map(function (x) {
          var d = x.ore - snit, niv = x.ore <= min + (max - min) * 0.33 ? ['gron', 'Billig'] : (x.ore >= min + (max - min) * 0.72 ? ['rod', 'Dyr'] : ['', 'Middel']);
          var erNu = erIdag && x.t.getHours() === nu.getHours();
          return '<tr' + (erNu ? ' class="vinder"' : '') + '><th scope="row" data-label="Time">kl. ' + pad(x.t.getHours()) + '–' + pad((x.t.getHours() + 1) % 24) + (erNu ? ' <span class="maerke gul">Nu</span>' : '') + '</th>' +
            '<td class="tal" data-label="Spotpris inkl. moms"><b>' + krf(x.ore) + ' kr.</b></td><td class="tal" data-label="Mod døgnets snit">' + (d >= 0 ? '+' : '−') + krf(Math.abs(d)) + ' kr.</td>' +
            '<td data-label="Niveau"><span class="maerke ' + niv[0] + '">' + niv[1] + '</span></td></tr>';
        }).join('');
      }
      // Billigste sammenhængende timer (kun fremtidige timer, når vi ser på i dag)
      var vu = $('#vinduer');
      if (vu) {
        var fra = erIdag ? dagIdag.filter(function (x) { return x.t.getHours() >= nu.getHours(); }).concat(harImorgen ? dagImorgen : []) : dag;
        var bedst = function (n) { var b = null; for (var i = 0; i + n <= fra.length; i++) { var sum = 0; for (var j = 0; j < n; j++) sum += fra[i + j].ore; if (!b || sum < b.sum) b = { i: i, sum: sum }; } return b; };
        vu.innerHTML = [[2, 'Vask eller opvask (2 timer)'], [4, 'Tørretumbler + vask (4 timer)'], [6, 'Opladning af elbil (6 timer)']].map(function (v) {
          var b = bedst(v[0]); if (!b) return '<li><span>' + v[1] + '</span><b>Vent på morgendagens priser (ca. kl. 13)</b></li>';
          var st = fra[b.i].t.getHours(), sl = (fra[b.i + v[0] - 1].t.getHours() + 1) % 24;
          return '<li><span>' + v[1] + '</span><b class="tal">' + (erIdag && dagStr(fra[b.i].t) > idag ? 'i morgen ' : '') + 'kl. ' + pad(st) + '–' + pad(sl) + '</b><small>snit ' + krf(b.sum / v[0]) + ' kr./kWh</small></li>';
        }).join('');
      }
      var ek = $('#eksempler');
      if (ek) {
        var nuPris = (erIdag ? nuT.ore : snit) / 100, fmtKr = function (n) { return n.toLocaleString('da-DK', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' kr.'; };
        ek.innerHTML = [['En vask (0,8 kWh)', 0.8], ['En opvask (1 kWh)', 1], ['En tur i tørretumbleren (2 kWh)', 2], ['Opladning af elbil (40 kWh)', 40]].map(function (x) {
          return '<li><span>' + x[0] + '</span><b class="tal">' + fmtKr(x[1] * nuPris) + '</b><small>billigst i dag: ' + fmtKr(x[1] * min / 100) + '</small></li>'; }).join('');
      }
      try { document.dispatchEvent(new CustomEvent('elpris', { detail: { nu: nuT.ore, min: min, max: max, snit: snit } })); } catch (e) {}
      
      saet('#hentet', 'kl. ' + pad(nu.getHours()) + '.' + pad(nu.getMinutes()));
      saet('#kilde', res.kilde);
      $$('[data-snap="snap-tekst"]').forEach(function (x) { x.textContent = ''; });
      live.classList.add('klar');
    }
    var sidsteFejl = '';
    function fejl() {
      var graf = $('#graf');
      var harSnap = ($('#pris-nu') || {}).textContent && $('#pris-nu').textContent !== '–';
      if (harSnap) return; // statisk øjebliksbillede fra seneste udgivelse bliver stående
      if (graf && graf.hasAttribute('hidden')) { var sek = live.closest('section'); if (sek) sek.hidden = true; return; }
      if (graf) graf.innerHTML = '<p class="graf-fejl">Vi kan ikke hente dagens priser lige nu. Prøv at genindlæse siden om lidt – eller se priserne direkte hos <a href="https://www.energidataservice.dk/" rel="noopener">Energi Data Service</a>.</p>';
    }
    function hent() {
      $$('.omraade:not(.dagvalg) button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.o === omr ? 'true' : 'false'); });
      var o = omr, kopi = laes(o);
      if (kopi) { try { vis(kopi); } catch (e) {} }
      hentReserve(o, true)
        .catch(function (e1) { sidsteFejl = 'Server: ' + (e1 && e1.message || e1); return hentEnerginet(o); })
        .catch(function (e2) { sidsteFejl += ' | Energinet: ' + (e2 && e2.message || e2); return hentReserve(o); })
        .then(function (res) { if (!res.gammel) gem(o, res); vis(res); })
        .catch(function (e3) { sidsteFejl += ' | Reserve: ' + (e3 && e3.message || e3); if (!kopi) fejl(); });
    }
    $$('.dagvalg button').forEach(function (b) { b.addEventListener('click', function () { if (b.disabled) return; visDag = b.dataset.d; if (sidste) vis(sidste); }); });
    $$('.omraade:not(.dagvalg) button').forEach(function (b) { b.addEventListener('click', function () {
      omr = b.dataset.o; try { localStorage.setItem('omraade', omr); } catch (e) {} hent();
    }); });
    hent();
  }


  /* ---------- Apparat-tabeller: pris ved spotprisen lige nu ---------- */
  if ($('table.apparater')) document.addEventListener('elpris', function (ev) {
    var d = ev.detail, f2 = function (n) { return n.toLocaleString('da-DK', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' kr.'; };
    $$('table.apparater tbody tr').forEach(function (r) {
      var k = +r.dataset.kwh, a = $('.nu b', r), b = $('.lav', r);
      if (a) a.textContent = f2(k * d.nu / 100); if (b) b.textContent = f2(k * d.min / 100);
    });
  });

  /* ---------- Statistik, seneste 30 dage (hentes først, når sektionen er tæt på) ---------- */
  var st = $('#stat30');
  if (st) {
    var p2 = function (n) { return (n < 10 ? '0' : '') + n; }, ds = function (d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
    var hentet = null;
    var hentStat = function () {
      var o = 'DK1'; try { o = localStorage.getItem('omraade') || 'DK1'; } catch (e) {}
      if (hentet === o) return; hentet = o;
      var til = new Date(), fra = new Date(til.getTime() - 30 * 864e5);
      var url = 'https://api.energidataservice.dk/dataset/DayAheadPrices?start=' + ds(fra) + 'T00:00&end=' + ds(til) + 'T00:00&filter=' + encodeURIComponent(JSON.stringify({ PriceArea: [o] })) + '&limit=4000';
      var forsog = function (n) {
        return fetch(url).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
          .catch(function (e) { if (n <= 0) throw e; return new Promise(function (ok) { setTimeout(ok, 2500); }).then(function () { return forsog(n - 1); }); });
      };
      forsog(2).then(function (j) {
        var rk = (j.records || []).map(function (x) { return { t: new Date(x.TimeDK || x.HourDK), o: (x.DayAheadPriceDKK != null ? x.DayAheadPriceDKK : x.SpotPriceDKK) / 10 * 1.25 }; }).filter(function (x) { return !isNaN(x.t) && isFinite(x.o); });
        if (rk.length < 200) throw 0;
        var T = [], U = [], i; for (i = 0; i < 24; i++) T.push([0, 0]); for (i = 0; i < 7; i++) U.push([0, 0]);
        var sum = 0, timer = {};
        rk.forEach(function (x) { var h = x.t.getHours(), u = (x.t.getDay() + 6) % 7; T[h][0] += x.o; T[h][1]++; U[u][0] += x.o; U[u][1]++; sum += x.o; var k = ds(x.t) + h; (timer[k] = timer[k] || [0, 0]); timer[k][0] += x.o; timer[k][1]++; });
        var tS = T.map(function (a) { return a[1] ? a[0] / a[1] : 0; }), uS = U.map(function (a) { return a[1] ? a[0] / a[1] : 0; });
        var neg = Object.keys(timer).filter(function (k) { return timer[k][0] / timer[k][1] < 0; }).length;
        var mi = tS.indexOf(Math.min.apply(0, tS)), ma = tS.indexOf(Math.max.apply(0, tS));
        var saet2 = function (id, v) { var el = $(id); if (el) el.textContent = v; };
        saet2('#s-snit', krf(sum / rk.length)); saet2('#s-billig', 'kl. ' + p2(mi) + '–' + p2((mi + 1) % 24)); saet2('#s-dyr', 'kl. ' + p2(ma) + '–' + p2((ma + 1) % 24)); saet2('#s-neg', neg);
        var tegn = function (id, v, navne) { var top = Math.max.apply(0, v.concat([1])), lo = Math.min.apply(0, v), hi = Math.max.apply(0, v);
          $(id).innerHTML = v.map(function (x, i) { var kl = x <= lo + (hi - lo) * 0.33 ? ' lav' : (x >= lo + (hi - lo) * 0.72 ? ' hoj' : ''); return '<div class="s' + kl + '" tabindex="0" style="height:' + Math.max(4, x / top * 100).toFixed(1) + '%;animation-delay:' + i * 15 + 'ms" data-t="' + navne(i) + ': ' + krf(x) + ' kr."></div>'; }).join(''); };
        tegn('#s-timer', tS, function (i) { return 'kl. ' + p2(i); }); tegn('#s-uge', uS, function (i) { return ['mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag', 'søndag'][i]; });
        var dage = ['mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag', 'søndag'], bu = uS.indexOf(Math.min.apply(0, uS));
        saet2('#s-tekst', 'De seneste 30 dage i ' + (o === 'DK1' ? 'Vestdanmark' : 'Østdanmark') + ': i gennemsnit var strømmen billigst kl. ' + p2(mi) + '–' + p2((mi + 1) % 24) + ' (' + krf(tS[mi]) + ' kr.) og dyrest kl. ' + p2(ma) + '–' + p2((ma + 1) % 24) + ' (' + krf(tS[ma]) + ' kr.). Billigste ugedag var ' + dage[bu] + '. Spotpris inkl. moms. Kilde: Energi Data Service (Energinet).');
      }).catch(function () {
        hentet = null;
        var harSnap = ($('#s-snit') || {}).textContent && $('#s-snit').textContent.trim() !== '–';
        if (harSnap) return; // behold øjebliksbilledet fra seneste udgivelse
        var g = $('#s-timer'); if (g) g.innerHTML = '<p class="graf-fejl">Statistikken kan ikke hentes lige nu. Prøv at genindlæse siden om lidt.</p>';
      });
    };
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es, io) { if (es[0].isIntersecting) { hentStat(); } }, { rootMargin: '600px' }).observe(st); else hentStat();
    $$('.omraade:not(.dagvalg) button').forEach(function (b) { b.addEventListener('click', function () { setTimeout(hentStat, 50); }); });
  }

  /* ---------- Indholdsfortegnelse: markér aktiv sektion ---------- */
  var links = $$('.indhold a');
  if (links.length && 'IntersectionObserver' in window) {
    var map = {};
    links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { links.forEach(function (l) { l.classList.remove('aktiv'); }); if (map[e.target.id]) map[e.target.id].classList.add('aktiv'); } });
    }, { rootMargin: '-15% 0px -70% 0px' });
    Object.keys(map).forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
  }

  /* ---------- Mobil-CTA: vis efter lidt scroll ---------- */
  var cta = $('.mobil-cta');
  if (cta) window.addEventListener('scroll', function () { cta.classList.toggle('vis', window.scrollY > 700); }, { passive: true });
})();
