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
    var sortMode = ber.getAttribute('data-sort') === 'pris' ? 'pris' : 'partner';
    var SCX = window.SCORE || {}, SCD = window.SCOREDEL || {}, NETB = null, treSvar = $('#tre-svar');
    var MDR = ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december'];
    var datoTekst = function (d) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? (+m[3]) + '. ' + MDR[+m[2] - 1] + ' ' + m[1] : ''; };
    var scoreLinje = function (s) { var sc = SCX[s.slug], d = SCD[s.slug]; if (!sc) return ''; return '<small class="r-sc">Min score ' + sc + (d ? ': pris ' + d[0] + ', ' + (d[1] ? 'tilfredshed ' + d[1] + ', ' : '') + 'vilkår ' + d[2] : '') + '</small>'; };
    var kildeLinje = function (p) { if (!p.kilde) return ''; return '<small class="r-kilde"><a href="' + p.kilde + '" rel="noopener" target="_blank">Selskabets prisside</a>' + (p.tjekket ? ', tjekket ' + datoTekst(p.tjekket) : '') + '</small>'; };
    var helLinje = function (x, kwh) { if (!NETB) return ''; return '<small class="r-hel">Hele regningen ca. ' + kr((x.aar + NETB.f(kwh)) / 12) + '/md.</small>'; };
    var cta = function (x, kwh, pos) { return x.s.partner === false ? '<a class="knap neutral" href="' + rod + 'elselskaber/' + x.s.slug + '/">Læs anmeldelse</a>' : '<a class="knap" href="' + rod + 'go/' + x.s.slug + '/" rel="sponsored nofollow noopener" target="_blank" data-pos="' + pos + '" aria-label="Se aftalen hos ' + x.s.navn + ' (reklamelink)">Se aftalen</a><span class="annonce">Reklamelink</span>'; };
    var tegnTre = function (rp, kwh) {
      if (!treSvar) return;
      var b0 = rp[0], bp = rp.filter(function (x) { return x.s.partner; })[0];
      var bs = rp.slice().sort(function (a, c) { return parseFloat((SCX[c.s.slug] || '0').replace(',', '.')) - parseFloat((SCX[a.s.slug] || '0').replace(',', '.')); })[0];
      var kort = function (titel, x, ekstra) { return '<div class="ts-k"><span class="ts-t">' + titel + (x.s.partner ? ' <i class="ts-a">Annonce</i>' : '') + '</span><b class="ts-n"><a href="' + rod + 'elselskaber/' + x.s.slug + '/">' + x.s.navn + '</a></b><span class="ts-p tal">' + kr(x.aar) + ' <small>om året til elselskabet</small></span><span class="ts-e">' + ekstra + '</span><span class="ts-c">' + cta(x, kwh, 'tre-svar') + '</span></div>'; };
      treSvar.innerHTML = kort('Billigst af alle 26', b0, b0.s.partner ? 'Vi får betaling, hvis du skifter via linket.' : 'Vi samarbejder ikke med ' + b0.s.navn + ' og tjener intet på det.') +
        (bp ? kort('Billigst blandt vores partnere', bp, kr(bp.aar - b0.aar) + ' dyrere om året end den billigste.') : '') +
        (bs ? kort('Højeste samlede score', bs, 'Score ' + SCX[bs.s.slug] + ' af 10 for pris, tilfredshed og vilkår.') : '');
    };
    var tegn = function () {
      var kwh = +slider.value, rp = rangliste(kwh);
      var r = sortMode === 'pris' ? rp : rp.filter(function (x) { return x.s.partner; }).concat(rp.filter(function (x) { return !x.s.partner; }));
      var forsteIkke = sortMode === 'pris' ? -1 : r.findIndex(function (x) { return !x.s.partner; });
      tal.textContent = kwh.toLocaleString('da-DK');
      slider.setAttribute('aria-valuetext', kwh + ' kWh om året');
      ul.innerHTML = r.map(function (x, i) {
        return (i === forsteIkke ? '<li class="skille">Øvrige selskaber, som vi ikke samarbejder med</li>' : '') + '<li' + (erMin(x) ? ' class="min"' : '') + '><span class="nr">' + (i + 1) + '</span>' +
          (x.s.logo ? '<img src="' + rod + 'assets/img/logos/' + x.s.logo + '" alt="' + x.s.navn + ' logo" width="92" height="30" loading="lazy">' : '<span class="tekstlogo" aria-hidden="true">' + x.s.navn + '</span>') +
          '<span class="navn"><a href="' + rod + 'elselskaber/' + x.s.slug + '/">' + x.s.navn + '</a>' + (erMin(x) ? ' <span class="maerke gul">Din aftale i dag</span>' : '') + (sortMode === 'pris' && x.s.partner ? ' <i class="ts-a">Annonce</i>' : '') + '<small>' + x.p.navn + ': ' + fmt(x.p.tillaeg, 1) + ' øre/kWh + ' + fmt(aboVed(x.p, kwh), 2) + ' kr./md.</small>' + scoreLinje(x.s) + kildeLinje(x.p) + '</span>' +
          '<span class="pris tal">' + kr(x.aar) + '<small>pr. år til elselskabet</small>' + helLinje(x, kwh) + '</span>' +
          (x.s.partner === false
            ? '<span class="rcta"><a class="knap neutral" href="' + x.s.web + '" rel="nofollow noopener" target="_blank" data-pos="beregner" aria-label="Se hos selskabet: ' + x.s.navn + '">Se hos selskabet</a></span></li>'
            : '<span class="rcta"><a class="knap" href="' + rod + 'go/' + x.s.slug + '/" rel="sponsored nofollow noopener" target="_blank" data-pos="beregner" aria-label="Se aftalen hos ' + x.s.navn + ' (reklamelink)">' + knapTekst(x, kwh) + '</a><span class="annonce">Reklamelink</span></span></li>');
      }).join('');
      tegnTre(rp, kwh);
      var forskel = rp[rp.length - 1].aar - rp[0].aar;
      if (spar) spar.innerHTML = 'Ved <b>' + kwh.toLocaleString('da-DK') + ' kWh</b> er der <b>' + kr(forskel) + '</b> om året til forskel på den billigste og den dyreste aftale i min sammenligning.';
      $$('.typer button', ber).forEach(function (b) { b.setAttribute('aria-pressed', (+b.dataset.kwh === kwh) ? 'true' : 'false'); });
    };
    if (mit && mit.kwh) slider.value = Math.min(15000, Math.max(1000, mit.kwh));
    slider.addEventListener('input', function () { mit = mit || {}; mit.kwh = +slider.value; gemMit(); tegn(); });
    document.addEventListener('mit-el', function () { if (mit && mit.kwh) slider.value = Math.min(15000, Math.max(1000, mit.kwh)); tegn(); });
    $$('.sortvalg button', ber).forEach(function (b) { b.addEventListener('click', function () {
      sortMode = b.dataset.sort; ber.classList.toggle('pris', sortMode === 'pris'); $$('.sortvalg button', ber).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); tegn(); }); });
    $$('.typer button', ber).forEach(function (b) { b.addEventListener('click', function () { slider.value = b.dataset.kwh; tegn(); }); });
    tegn();
    // Hele regningen ved siden af elselskabets del: spot, nettarif, tariffer og elafgift fra samme datafil som resten af siden
    if (ber.hasAttribute('data-hel') && window.fetch) fetch(rod + 'data/nettariffer.json').then(function (r) { return r.json(); }).then(function (d) {
      var gemt = {}; try { gemt = JSON.parse(localStorage.getItem('mit-net')) || {}; } catch (e) {}
      var k = gemt.net && d.net[gemt.net] ? gemt.net : 'n1', n = d.net[k], st = d.stat, ore = (d.spot30[n.omraade] + n.snit + st.system + st.transmission + st.elafgift) * 1.25;
      NETB = { navn: n.navn, egen: k === gemt.net, f: function (kwh) { return ore * kwh / 100 + 12 * (n.abo || 0) * 1.25; } };
      var hn = $('#hel-note'); if (hn) hn.innerHTML = 'Hele regningen er regnet med nettariffen hos ' + n.navn + ', spotprisen de seneste 30 dage, tariffer, elafgift og moms.' + (NETB.egen ? '' : ' <a href="' + rod + 'kwh-pris/#helregning">Skriv dit postnummer</a> for at bruge dit eget netselskab.');
      tegn();
    }).catch(function () {});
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

  $$('.rang-blok[data-start="pris"] .sortvalg button[data-sort="pris"]').forEach(function (b) { b.click(); });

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
      var flere = andre.slice(visBedst ? 1 : 0).filter(function (x) { return nu === null || x.aar < nu - 1; }).slice(0, 2);
      var liste = flere.map(function (x) { return raekke(x, nu); }).join('');
      if (nu !== null) liste += raekke(mig, nu, true);
      h += '<p class="g3-h">' + (!flere.length ? 'Din aftale i dag' : visBedst ? (nu !== null ? 'Andre aftaler, der er billigere end din' : 'Andre gode aftaler') : 'Billigste aftaler via os') + '</p><div class="g3-liste">' + liste + '</div>';
      if (!b0.s.partner && b0.s.slug !== gSlug && (nu === null || nu - b0.aar >= 25)) h += '<p class="mnote">Billigst i min sammenligning ved ' + kwhT + ' kWh er <a href="' + grod + 'elselskaber/' + b0.s.slug + '/">' + b0.s.navn + '</a> med ' + kr(b0.aar) + ' om året. Vi samarbejder ikke med ' + b0.s.navn + ', så selskabet står efter vores partnere i listen.</p>';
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
    var fra = (location.search.match(/[?&]fra=([a-z0-9-]+)/) || location.hash.match(/^#fra-([a-z0-9-]+)/) || [])[1];
    if (/^#fra-/.test(location.hash)) { var sb0 = document.getElementById('sparberegner'); if (sb0) setTimeout(function () { sb0.scrollIntoView(); }, 0); }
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
    function maxTidag(a) { return a.reduce(function (p, c) { return !p || c.ore > p.ore ? c : p; }, null); }
    // Pris i alt: spot + nettarif (dit netselskab) + Energinets tariffer + elafgift, alt inkl. moms
    var modus = 'alt', NETD = null, PN = null, mitNet = {}, valgtTime = null;
    try { modus = localStorage.getItem('pris-modus') === 'spot' ? 'spot' : 'alt'; mitNet = JSON.parse(localStorage.getItem('mit-net')) || {}; } catch (e) {}
    if (!$('#graf') || $('#graf').hasAttribute('hidden')) modus = 'spot'; // små pris-felter uden graf viser altid ren spotpris
    var STDNET = { DK1: 'n1', DK2: 'radius' };
    function netNu() { if (!NETD) return null; var k = mitNet.net; if (!k || !NETD.net[k] || NETD.net[k].omraade !== omr) k = STDNET[omr]; return NETD.net[k] ? { k: k, n: NETD.net[k], egen: k === mitNet.net } : null; }
    function tillaegTime(n, h) { var st = NETD.stat; return { net: (n.tarif[h] || 0) * 1.25, energinet: (st.system + st.transmission) * 1.25, afgift: st.elafgift * 1.25 }; }
    var netKlar = hentJson('/data/nettariffer.json?d=' + dagStr(new Date())).then(function (d) { if (d && d.net && d.stat) NETD = d; }).catch(function () {});
    // Teksten "Strømpriser lige nu" øverst: regnes ud i browseren fra de samme tal som grafen, så den altid følger dagen
    function dagTekst() {
      var el = document.querySelector('[data-snap="dag-tekst"]'); if (!el) return;
      var d = new Date(), idag = dagStr(d);
      Promise.all([hentJson('/data/spot.php?t=' + idag + '-' + pad(d.getHours()) + Math.floor(d.getMinutes() / 10)), netKlar]).then(function (r) {
        var j = r[0]; if (!NETD || !j) return;
        var MD = ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december'];
        var dagPris = function (o) {
          var n = NETD.net[STDNET[o]], sum = {}, ant = {};
          (j[o] || []).forEach(function (x) { var t = new Date(x[0]); if (isNaN(t) || dagStr(t) !== idag || !isFinite(x[1])) return; var h = t.getHours(); sum[h] = (sum[h] || 0) + x[1]; ant[h] = (ant[h] || 0) + 1; });
          return Object.keys(sum).map(function (h) { h = +h; var e = tillaegTime(n, h); return { h: h, ore: sum[h] / ant[h] * 125 + e.net + e.energinet + e.afgift }; }).sort(function (a, b) { return a.h - b.h; });
        };
        var v = dagPris('DK1'), oe = dagPris('DK2'); if (v.length < 20 || oe.length < 20) return;
        var snit = function (a) { return a.reduce(function (p, c) { return p + c.ore; }, 0) / a.length; };
        var lav = v.reduce(function (p, c) { return c.ore < p.ore ? c : p; }), hoj = v.reduce(function (p, c) { return c.ore > p.ore ? c : p; });
        var kl = function (x) { return 'kl. ' + pad(x.h) + '–' + pad((x.h + 1) % 24); };
        el.innerHTML = 'I dag, ' + d.getDate() + '. ' + MD[d.getMonth()] + ' ' + d.getFullYear() + ', koster strøm i gennemsnit <b>' + krf(snit(v)) + ' kr. pr. kWh i Vestdanmark</b> og <b>' + krf(snit(oe)) + ' kr. i Østdanmark</b>, alt inkl. I Vestdanmark er strømmen billigst ' + kl(lav) + ' med ' + krf(lav.ore) + ' kr. og dyrest ' + kl(hoj) + ' med ' + krf(hoj.ore) + ' kr. Tallene er spotpris, nettarif hos N1 og Radius, Energinets tariffer, elafgift og moms, men uden dit elselskabs tillæg.';
      }).catch(function () {});
    }
    dagTekst(); setInterval(dagTekst, 600000);
    $$('.taend-valg button').forEach(function (k) { k.addEventListener('click', function () { $$('.taend-valg button').forEach(function (o) { o.setAttribute('aria-pressed', o === k ? 'true' : 'false'); }); if (sidste) vis(sidste); }); });
    if ($('#taend-dag')) $('#taend-dag').addEventListener('change', function () { if (sidste) vis(sidste); });
    function hentPN() { return PN ? Promise.resolve(PN) : hentJson('/data/postnr.json').then(function (d) { PN = d; return d; }); }
    function vis(res) {
      sidste = res;
      var timer = tilTimer(res.raekker), nu = new Date(), idag = res.gammel || dagStr(nu);
      var nt = netNu(), alt = modus === 'alt' && !!nt;
      timer.forEach(function (x) { x.spot = x.ore; if (nt) { x.d = tillaegTime(nt.n, x.t.getHours()); x.ialt = x.spot + x.d.net + x.d.energinet + x.d.afgift; if (alt) x.ore = x.ialt; } });
      var prisNavn = alt ? 'Pris i alt' : 'Spotpris';
      var tit = $('.live-top > p'); if (tit) tit.innerHTML = '<span class="puls"></span>' + (alt ? 'Pris i alt inkl. moms · ' + nt.n.navn : 'Spotpris inkl. moms');
      var pvT = $('#pv-tekst'); if (pvT) pvT.textContent = alt ? 'Du ser spotpris, nettarif til ' + nt.n.navn + ', Energinets tariffer, elafgift og moms. Dit elselskabs tillæg og abonnement er ikke med.' + (nt.egen ? '' : ' Skriv dit postnummer for at se prisen hos dit eget netselskab.') : 'Du ser kun spotprisen inkl. moms. Nettarif, Energinets tariffer og elafgift kommer oveni.';
      $$('.pv-modus button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.m === modus ? 'true' : 'false'); });
      var pvS = $('#pv-net'); if (pvS && nt && pvS.value !== nt.k) pvS.value = nt.k;
      var UG = ['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'], MDN = ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december'];
      var note = $('#pris-note'), grafEl = $('#graf');
      if (res.gammel) {
        var gd = new Date(res.gammel + 'T12:00:00');
        if (!note && grafEl && grafEl.parentNode) { note = document.createElement('p'); note.id = 'pris-note'; note.className = 'pris-note'; note.setAttribute('role', 'status'); grafEl.parentNode.insertBefore(note, grafEl); }
        if (note) { note.hidden = false; note.textContent = 'Dagens priser kan ikke hentes lige nu. Du ser priserne for ' + UG[gd.getDay()] + ' ' + gd.getDate() + '. ' + MDN[gd.getMonth()] + '. Prøv at genindlæse siden om lidt.'; }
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
          return '<div class="s' + kl + '" tabindex="0" data-i="' + i + '" style="height:' + h.toFixed(1) + '%;animation-delay:' + (i * 18) + 'ms" data-t="kl. ' + pad(x.t.getHours()) + ': ' + krf(x.ore) + ' kr."></div>';
        }).join('');
        graf.setAttribute('aria-label', prisNavn + ' time for time ' + (erIdag ? 'i dag' : 'i morgen') + ' i ' + omr + '. Lavest ' + krf(min) + ' kr., højest ' + krf(max) + ' kr. pr. kWh inkl. moms.');
      }
      var imorgen = timer.filter(function (x) { return dagStr(x.t) > idag; });
      var im = $('#imorgen');
      if (im) im.textContent = imorgen.length >= 20
        ? (function () { var sm = imorgen.reduce(function (a, b) { return a + b.ore; }, 0) / imorgen.length, si = dagIdag.length ? dagIdag.reduce(function (a, b) { return a + b.ore; }, 0) / dagIdag.length : 0, pc = si > 0 ? Math.round((sm - si) / si * 100) : 0;
            return 'I morgen ligger gennemsnittet på ' + krf(sm) + ' kr./kWh inkl. moms' + (si > 0 && pc !== 0 ? '. Det er ' + Math.abs(pc) + ' % ' + (pc < 0 ? 'billigere' : 'dyrere') + ' end i dag.' : '.'); })()
        : 'Morgendagens priser offentliggøres normalt omkring kl. 13.';
      // Tabel time for time
      var tb = $('#timetabel');
      if (tb) {
        var th = tb.parentNode.querySelector('thead th:nth-child(2)'); if (th) th.textContent = prisNavn + ' inkl. moms';
        var cap = $('#tt-cap'); if (cap) cap.textContent = prisNavn + ' time for time ' + (erIdag ? 'i dag' : 'i morgen') + ', ' + (omr === 'DK1' ? 'Vestdanmark (DK1)' : 'Østdanmark (DK2)');
        tb.innerHTML = dag.map(function (x) {
          var d = x.ore - snit, niv = x.ore <= min + (max - min) * 0.33 ? ['gron', 'Billig'] : (x.ore >= min + (max - min) * 0.72 ? ['rod', 'Dyr'] : ['', 'Middel']);
          var erNu = erIdag && x.t.getHours() === nu.getHours();
          return '<tr' + (erNu ? ' class="vinder"' : '') + '><th scope="row" data-label="Time">kl. ' + pad(x.t.getHours()) + '–' + pad((x.t.getHours() + 1) % 24) + (erNu ? ' <span class="maerke gul">Nu</span>' : '') + '</th>' +
            '<td class="tal" data-label="' + prisNavn + ' inkl. moms"><b>' + krf(x.ore) + ' kr.</b></td><td class="tal" data-label="Mod døgnets snit">' + (d >= 0 ? '+' : '−') + krf(Math.abs(d)) + ' kr.</td>' +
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
      // Hvornår skal jeg tænde: billigste vindue fra nu for det valgte apparat
      var tr = $('#taend-res');
      if (tr) {
        var tb2 = $('.taend-valg button[aria-pressed="true"]') || $('.taend-valg button'), tkwh = +tb2.getAttribute('data-kwh'), tn = +tb2.getAttribute('data-t'), tnavn = tb2.getAttribute('data-n');
        var kunDag = $('#taend-dag') && $('#taend-dag').checked, tbar = $('#taend-bar');
        var fraP = res.gammel ? [] : dagIdag.filter(function (x) { return x.t.getHours() >= nu.getHours(); }).concat(harImorgen ? dagImorgen : []);
        var okVindue = function (i) { if (!kunDag) return true; for (var j = 0; j < tn; j++) { var h = fraP[i + j].t.getHours(); if (h < 6 || h > 22) return false; } return true; };
        var snitFra = function (i) { var sum = 0; for (var j = 0; j < tn; j++) sum += fraP[i + j].ore; return sum / tn; };
        var bedstP = null; for (var pi = 0; pi + tn <= fraP.length; pi++) { if (!okVindue(pi)) continue; var sn = snitFra(pi); if (!bedstP || sn < bedstP.snit - 0.001) bedstP = { i: pi, snit: sn }; }
        var kr2 = function (n) { return n.toLocaleString('da-DK', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' kr.'; };
        if (!bedstP) { tr.innerHTML = '<p>' + (res.gammel ? 'Dagens priser kan ikke hentes lige nu. Prøv igen om lidt.' : 'Der er ikke timer nok tilbage i dag. Morgendagens priser kommer normalt omkring kl. 13.') + '</p>'; if (tbar) tbar.innerHTML = ''; }
        else {
          var st2 = fraP[bedstP.i].t, sl2 = (fraP[bedstP.i + tn - 1].t.getHours() + 1) % 24, imorgenP = dagStr(st2) > idag;
          var hvornaar = (imorgenP ? (st2.getHours() < 6 ? 'i nat ' : 'i morgen ') : '') + 'kl. ' + pad(st2.getHours()) + ' til ' + pad(sl2);
          var prisB = tkwh * bedstP.snit / 100, harNu = fraP.length >= tn, prisN = harNu ? tkwh * snitFra(0) / 100 : null, sparP = prisN !== null ? prisN - prisB : 0;
          var nuErBedst = bedstP.i === 0 || sparP < 0.005;
          tr.innerHTML = '<p class="taend-svar">' + (nuErBedst ? 'Start nu' : 'Start ' + hvornaar) + '</p>' +
            '<p class="taend-tal">' + (nuErBedst ? 'Det bliver ikke billigere i de timer, jeg kender prisen på. ' + tnavn.charAt(0).toUpperCase() + tnavn.slice(1) + ' koster ' + kr2(prisB) + ' lige nu.'
              : tnavn.charAt(0).toUpperCase() + tnavn.slice(1) + ' koster <b>' + kr2(prisB) + '</b> ' + hvornaar + ' mod ' + kr2(prisN) + ', hvis du starter nu. <b class="taend-spar">Du sparer ' + kr2(sparP) + '</b>') + '</p>';
          if (tbar) {
            var vv = fraP.map(function (x) { return x.ore; }), mx = Math.max.apply(0, vv), mn = Math.min(Math.min.apply(0, vv), 0), sp2 = (mx - mn) || 1;
            tbar.innerHTML = fraP.map(function (x, i) { var inde = i >= bedstP.i && i < bedstP.i + tn, h = x.t.getHours();
              return '<span class="' + (inde ? 'on' : '') + '" style="height:' + Math.max(6, (x.ore - mn) / sp2 * 100).toFixed(0) + '%" title="kl. ' + pad(h) + ': ' + krf(x.ore) + ' kr."></span>' + ((h % 6 === 0 || i === 0) ? '<i style="left:' + (i / fraP.length * 100).toFixed(1) + '%">' + pad(h) + '</i>' : ''); }).join('');
          }
        }
        var tnote = $('#taend-pris'); if (!tnote) { tnote = document.createElement('p'); tnote.id = 'taend-pris'; tnote.className = 'svag'; tr.parentNode.insertBefore(tnote, $('#taend-note')); }
        tnote.textContent = alt ? 'Regnet med prisen i alt hos ' + nt.n.navn + ' inkl. moms (spotpris, nettarif, tariffer og elafgift). Dit elselskabs tillæg kommer oveni og er ens hele døgnet.' : 'Regnet med spotprisen inkl. moms. Nettarif og afgifter kommer oveni.';
      }
      var ek = $('#eksempler');
      if (ek) {
        var nuPris = (erIdag ? nuT.ore : snit) / 100, fmtKr = function (n) { return n.toLocaleString('da-DK', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' kr.'; };
        var rest = erIdag ? dagIdag.filter(function (x) { return x.t.getHours() >= nu.getHours(); }).concat(harImorgen ? dagImorgen : []) : dag;
        var bil = rest.reduce(function (a, b) { return !a || b.ore < a.ore ? b : a; }, null) || nuT;
        var bilTid = (erIdag && dagStr(bil.t) > idag ? 'i morgen ' : '') + 'kl. ' + pad(bil.t.getHours());
        ek.innerHTML = [['En vask (0,8 kWh)', 0.8], ['En opvask (1 kWh)', 1], ['En tur i tørretumbleren (2 kWh)', 2], ['Opladning af elbil (40 kWh)', 40]].map(function (x) {
          var nuK = x[1] * nuPris, bilK = x[1] * bil.ore / 100, spar = nuK - bilK;
          return '<li><span>' + x[0] + '</span><b class="tal">' + fmtKr(nuK) + '</b><small>billigst ' + bilTid + ': ' + fmtKr(bilK) + (spar >= 0.05 ? ' · spar ' + fmtKr(spar) : '') + '</small></li>'; }).join('');
        var ekN = ek.parentNode.querySelector('p.svag'); if (ekN) ekN.textContent = alt ? 'Regnet med prisen i alt hos ' + nt.n.navn + ' inkl. moms. Dit elselskabs tillæg kommer oveni.' : 'Kun selve spotprisen inkl. moms. Tariffer og elselskabets tillæg kommer oveni.';
        var ekH = ek.parentNode.querySelector('h2'); if (ekH) ekH.textContent = erIdag ? 'Hvad koster det lige nu?' : 'Hvad koster det i morgen (gennemsnit)?';
      }
      var pd = $('#pv-dele');
      if (pd) {
        if (!nt) pd.hidden = true; else {
          var vt = (valgtTime !== null && dag[valgtTime]) ? dag[valgtTime] : nuT, dele = [['Spotpris', vt.spot], ['Nettarif til ' + nt.n.navn, vt.d.net], ['Energinets tariffer', vt.d.energinet], ['Elafgift', vt.d.afgift]], tot = vt.ialt, bredde = Math.max(tot, 1);
          pd.hidden = false;
          pd.innerHTML = '<h3>Sådan er prisen sat sammen kl. ' + pad(vt.t.getHours()) + '–' + pad((vt.t.getHours() + 1) % 24) + (erIdag ? '' : ' i morgen') + '</h3><ul class="hr-dele">' + dele.map(function (r) {
            return '<li><span>' + r[0] + '</span><span class="hr-bar"><i style="width:' + Math.max(1, Math.max(r[1], 0) / bredde * 100).toFixed(1) + '%"></i></span><b class="tal">' + krf(r[1]) + ' kr.</b></li>'; }).join('') +
            '<li class="sum"><span>I alt pr. kWh</span><span></span><b class="tal">' + krf(tot) + ' kr.</b></li></ul><p class="lille">Alle beløb er inkl. moms. Tryk på en søjle i grafen for at se en anden time. Oveni kommer dit elselskabs tillæg og abonnement samt netabonnement på ' + Math.round(nt.n.abo * 1.25) + ' kr. om måneden.</p>';
        }
      }
      var sv = dag.map(function (x) { return x.spot; });
      // Det levende svar: billigste time og billigste tre timer i træk, i dag og i morgen
      var sb = $('#svar-billigst');
      if (sb && dagIdag.length) {
        var lavest = function (a) { return a.reduce(function (p, c) { return !p || c.ore < p.ore ? c : p; }, null); };
        var tre = function (a) { var b = null; for (var i = 0; i + 3 <= a.length; i++) { var s = a[i].ore + a[i + 1].ore + a[i + 2].ore; if (!b || s < b.s) b = { i: i, s: s }; } return b; };
        var kl2 = function (x) { return 'kl. ' + pad(x.t.getHours()) + '–' + pad((x.t.getHours() + 1) % 24); };
        var hos = alt ? ' i alt hos ' + nt.n.navn : ' i spotpris';
        var li = lavest(dagIdag), ri = dagIdag.filter(function (x) { return x.t.getHours() >= nu.getHours(); }), t3 = tre(ri.concat(harImorgen ? dagImorgen : []));
        var s = '<b>I dag er strømmen billigst ' + kl2(li) + '</b>, hvor en kWh koster ' + krf(li.ore) + ' kr.' + hos + '. Dyrest er ' + kl2(maxTidag(dagIdag)) + ' med ' + krf(maxTidag(dagIdag).ore) + ' kr.';
        if (t3 && !res.gammel) { var kilde3 = ri.concat(harImorgen ? dagImorgen : []), a3 = kilde3[t3.i], b3 = kilde3[t3.i + 2]; s += ' Skal du bruge tre timer i træk fra nu, er det billigst ' + (dagStr(a3.t) > idag ? 'i morgen ' : '') + 'kl. ' + pad(a3.t.getHours()) + '–' + pad((b3.t.getHours() + 1) % 24) + ' (snit ' + krf(t3.s / 3) + ' kr.).'; }
        if (harImorgen) { var lm = lavest(dagImorgen), sm2 = dagImorgen.reduce(function (p, c) { return p + c.ore; }, 0) / dagImorgen.length, si2 = dagIdag.reduce(function (p, c) { return p + c.ore; }, 0) / dagIdag.length; s += ' <b>I morgen er den billigst ' + kl2(lm) + '</b> med ' + krf(lm.ore) + ' kr. Gennemsnittet i morgen er ' + krf(sm2) + ' kr. mod ' + krf(si2) + ' kr. i dag.'; }
        else s += ' Morgendagens priser kommer omkring kl. 13.';
        sb.innerHTML = s;
      }
      try { document.dispatchEvent(new CustomEvent('elpris', { detail: { nu: nuT.spot, min: Math.min.apply(0, sv), max: Math.max.apply(0, sv), snit: sv.reduce(function (a, b) { return a + b; }, 0) / sv.length } })); } catch (e) {}
      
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
      if (graf) graf.innerHTML = '<p class="graf-fejl">Dagens priser kan ikke hentes lige nu. Prøv at genindlæse siden om lidt – eller se priserne direkte hos <a href="https://www.energidataservice.dk/" rel="noopener">Energi Data Service</a>.</p>';
    }
    function hent() {
      $$('.omraade:not(.dagvalg) button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.o === omr ? 'true' : 'false'); });
      var o = omr, kopi = laes(o);
      if (kopi) { try { vis(kopi); } catch (e) {} }
      hentReserve(o, true)
        .catch(function (e1) { sidsteFejl = 'Server: ' + (e1 && e1.message || e1); return hentEnerginet(o); })
        .catch(function (e2) { sidsteFejl += ' | Energinet: ' + (e2 && e2.message || e2); return hentReserve(o); })
        .then(function (res) { if (!res.gammel) gem(o, res); return netKlar.then(function () { valgtTime = null; vis(res); }); })
        .catch(function (e3) { sidsteFejl += ' | Reserve: ' + (e3 && e3.message || e3); if (!kopi) fejl(); });
    }
    $$('.dagvalg button').forEach(function (b) { b.addEventListener('click', function () { if (b.disabled) return; visDag = b.dataset.d; if (sidste) vis(sidste); }); });
    $$('.omraade:not(.dagvalg) button').forEach(function (b) { b.addEventListener('click', function () {
      omr = b.dataset.o; try { localStorage.setItem('omraade', omr); } catch (e) {} hent();
    }); });
    // Betjening: pris i alt / kun spot, postnummer og netselskab
    var topEl = $('.live-top', live), grafBoks = $('#graf') && $('#graf').parentNode;
    if (topEl && $('#graf') && !$('#graf').hasAttribute('hidden')) {
      var pv = document.createElement('div'); pv.className = 'pv';
      pv.innerHTML = '<div class="pv-modus" role="group" aria-label="Vælg pris"><button type="button" data-m="alt" aria-pressed="' + (modus === 'alt') + '">Pris i alt</button><button type="button" data-m="spot" aria-pressed="' + (modus === 'spot') + '">Kun spotpris</button></div>' +
        '<label class="pv-pn">Dit postnummer <input type="text" id="pv-postnr" inputmode="numeric" maxlength="4" autocomplete="postal-code" placeholder="fx 8000" value="' + String(mitNet.postnr || '').replace(/[^0-9]/g, '') + '"></label>' +
        '<label class="pv-ns">Netselskab <select id="pv-net"></select></label><p class="pv-tekst lille" id="pv-tekst" aria-live="polite"></p>';
      topEl.parentNode.insertBefore(pv, topEl.nextSibling);
      if (grafBoks) { var pd0 = document.createElement('div'); pd0.id = 'pv-dele'; pd0.className = 'pv-dele'; pd0.hidden = true; grafBoks.appendChild(pd0); }
      var gemNet = function () { try { localStorage.setItem('mit-net', JSON.stringify(mitNet)); } catch (e) {} };
      var vaelgNet = function (k) {
        if (!NETD || !NETD.net[k]) return;
        mitNet.net = k; gemNet(); valgtTime = null;
        if (NETD.net[k].omraade !== omr) { omr = NETD.net[k].omraade; try { localStorage.setItem('omraade', omr); } catch (e) {} hent(); } else if (sidste) vis(sidste);
      };
      netKlar.then(function () {
        var sel = $('#pv-net'); if (!NETD) { pv.hidden = true; return; }
        sel.innerHTML = Object.keys(NETD.net).sort(function (a, b) { return NETD.net[a].navn.localeCompare(NETD.net[b].navn, 'da'); }).map(function (k) { return '<option value="' + k + '">' + NETD.net[k].navn + '</option>'; }).join('');
        var n0 = netNu(); if (n0) sel.value = n0.k;
        sel.addEventListener('change', function () { vaelgNet(sel.value); });
      });
      $('#pv-postnr').addEventListener('input', function () {
        var v = this.value.replace(/[^0-9]/g, ''); if (v.length !== 4) return;
        hentPN().then(function (pn) {
          var x = pn[String(+v)] || pn[v], a = x ? (Array.isArray(x) ? x : (x.net || [])) : [];
          a = a.filter(function (k) { return NETD && NETD.net[k]; });
          var t = $('#pv-tekst');
          if (!a.length) { if (t) t.textContent = 'Postnummer ' + v + ' er ikke på listen. Vælg dit netselskab i listen. Navnet står på din elregning.'; return; }
          mitNet.postnr = v; vaelgNet(a[0]);
          if (a.length > 1 && t) t.textContent += ' I ' + v + ' er der flere netselskaber: ' + a.map(function (k) { return NETD.net[k].navn; }).join(', ') + '. Vælg det rigtige i listen.';
        }).catch(function () {});
      });
      pv.addEventListener('click', function (e) { var b = e.target.closest('.pv-modus button'); if (!b) return; modus = b.dataset.m; try { localStorage.setItem('pris-modus', modus); } catch (e2) {} if (sidste) vis(sidste); });
      $('#graf').addEventListener('click', function (e) { var s = e.target.closest('.s'); if (!s || !s.hasAttribute('data-i')) return; valgtTime = +s.getAttribute('data-i'); if (sidste) vis(sidste); var p = $('#pv-dele'); if (p && p.scrollIntoView && window.innerWidth < 700) p.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
    }
    // Hold "lige nu" frisk: tegn om ved timeskift, og hent nye tal hvert 10. minut, når fanen er synlig
    var sidsteTime = new Date().getHours(), sidstHentet = Date.now();
    setInterval(function () {
      if (document.hidden) return;
      var h = new Date().getHours();
      if (Date.now() - sidstHentet > 10 * 60 * 1000) { sidstHentet = Date.now(); sidsteTime = h; hent(); }
      else if (h !== sidsteTime) { sidsteTime = h; valgtTime = null; if (sidste) vis(sidste); }
    }, 60000);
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
