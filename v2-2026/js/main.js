/* 4 Charge — v2-2026 */
(function () {
  'use strict';
  document.documentElement.classList.add('js');
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var reduz = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Destino dos leads: a mesma função da LP atual (api/lead.js). No localhost não há função: o envio é simulado. */
  var ENDPOINT = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? '' : '/api/lead';
  // página de obrigado da LP (mesmo projeto na Vercel); no localhost o servidor não tira o .html
  var OBRIGADO = ENDPOINT ? '/obrigado' : '/obrigado.html';
  var CHAVE_ETAPA = '4c_v2_lead';

  /* ---------- Topo e CTA fixo ---------- */
  var topo = $('#topo');
  var cta = $('.cta-fixo');
  var hero = $('.hero');
  var formTopo = $('#formulario');
  if ('IntersectionObserver' in window && cta) {
    var heroVisivel = true, formVisivel = true;
    var obsCta = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.target === hero) heroVisivel = e.isIntersecting;
        if (e.target === formTopo) formVisivel = e.isIntersecting;
      });
      cta.classList.toggle('is-visivel', !heroVisivel && !formVisivel);
    }, { threshold: 0 });
    obsCta.observe(hero); obsCta.observe(formTopo);
  }

  /* ---------- Entrada suave ---------- */
  var revs = $$('.reveal');
  if ('IntersectionObserver' in window && !reduz) {
    var obsRev = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-visivel'); obsRev.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    revs.forEach(function (el, i) {
      // pequenos atrasos em cards lado a lado
      var irmaos = el.parentElement ? $$(':scope > .reveal', el.parentElement) : [];
      var idx = irmaos.indexOf(el);
      if (idx > 0 && irmaos.length > 1) el.style.transitionDelay = Math.min(idx, 4) * 70 + 'ms';
      obsRev.observe(el);
    });
  } else {
    revs.forEach(function (el) { el.classList.add('is-visivel'); });
  }
  // rede de segurança: o que já passou pela tela aparece mesmo se o observador falhar
  var revTimer;
  function revelaVisiveis() {
    var limite = window.innerHeight;
    $$('.reveal:not(.is-visivel)').forEach(function (el) {
      if (el.getBoundingClientRect().top < limite) el.classList.add('is-visivel');
    });
  }
  window.addEventListener('scroll', function () { clearTimeout(revTimer); revTimer = setTimeout(revelaVisiveis, 250); }, { passive: true });
  window.addEventListener('load', function () { setTimeout(revelaVisiveis, 1500); });

  /* ---------- Contadores ---------- */
  var fmt = function (n) { return n.toLocaleString('pt-BR'); };
  function contar(el) {
    var alvo = +el.dataset.contar, ini = null, dur = 1400;
    if (reduz) { el.textContent = fmt(alvo); return; }
    function passo(t) {
      if (!ini) ini = t;
      var p = Math.min(1, (t - ini) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(Math.round(alvo * e));
      if (p < 1) requestAnimationFrame(passo);
    }
    requestAnimationFrame(passo);
  }
  if ('IntersectionObserver' in window) {
    var obsNum = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) inicia(e.target);
      });
    }, { threshold: .3 });
    var inicia = function (el) {
      if (el.hasAttribute('data-contou')) return;
      el.setAttribute('data-contou', '');
      obsNum.unobserve(el);
      contar(el);
    };
    $$('[data-contar]').forEach(function (el) { el.textContent = '0'; obsNum.observe(el); });
    // rede de segurança para contadores que o observador não pegou
    window.addEventListener('scroll', function () {
      $$('[data-contar]:not([data-contou])').forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0) inicia(el);
      });
    }, { passive: true });
  }

  /* ---------- Carrosséis (rolagem nativa) ---------- */
  $$('[data-carrossel]').forEach(function (c) {
    var trilho = $('.carrossel__trilho', c);
    var ant = $('.seta--ant', c), prox = $('.seta:not(.seta--ant)', c);
    function passo() {
      var item = trilho.firstElementChild;
      return item ? item.getBoundingClientRect().width + 20 : trilho.clientWidth;
    }
    function estado() {
      var max = trilho.scrollWidth - trilho.clientWidth - 2;
      ant.disabled = trilho.scrollLeft <= 2;
      prox.disabled = trilho.scrollLeft >= max;
      c.querySelector('.carrossel__ctrl').hidden = max <= 0;
    }
    ant.addEventListener('click', function () { trilho.scrollBy({ left: -passo(), behavior: reduz ? 'auto' : 'smooth' }); });
    prox.addEventListener('click', function () { trilho.scrollBy({ left: passo(), behavior: reduz ? 'auto' : 'smooth' }); });
    trilho.addEventListener('scroll', estado, { passive: true });
    window.addEventListener('resize', estado);
    trilho.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); prox.click(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); ant.click(); }
    });
    estado();
  });

  /* ---------- Vídeos do YouTube só no clique ---------- */
  function iframeYT(id, titulo) {
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1';
    f.title = titulo || 'Vídeo da 4 Charge';
    f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    f.allowFullscreen = true;
    return f;
  }
  $$('.video[data-yt]').forEach(function (v) {
    $('.video__play', v).addEventListener('click', function () {
      v.innerHTML = '';
      v.appendChild(iframeYT(v.dataset.yt, v.dataset.titulo));
    });
  });

  /* ---------- Depoimentos (Bunny Stream, mesmos vídeos de 4charge.com.br/franquia): player só no clique ---------- */
  $$('.video[data-bunny]').forEach(function (v) {
    $('.video__play', v).addEventListener('click', function () {
      var partes = v.dataset.bunny.split('/');
      var f = document.createElement('iframe');
      f.src = 'https://player.mediadelivery.net/embed/' + encodeURIComponent(partes[0]) + '/' + encodeURIComponent(partes[1]) +
        '?autoplay=true&preload=true&responsive=true';
      f.title = v.dataset.titulo || 'Depoimento';
      f.allow = 'accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      v.innerHTML = '';
      v.appendChild(f);
    });
  });

  /* ---------- Modais ---------- */
  /* ---------- Simulador (mesmas regras e textos da LP / 4charge.com.br/franquia) ---------- */
  (function simulador() {
    var raiz = $('.sim');
    if (!raiz) return;
    var PACKS = { 3: 290, 5: 390, 10: 690 };
    var CAP = 30;
    var ROY_BASE = 390, ROY_INCLUDED = 6, ROY_EXTRA = 39.9;
    var sim = { totens: 3, ads: 10, pack: 290 };
    var brl = function (n) {
      return 'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
    };
    var el = {
      totens: $$('[data-sim="totens"] button'),
      quick: $$('[data-sim="ads-quick"] button'),
      range: $('#sim-ads'), adsOut: $('#sim-ads-out'), occ: $('#sim-occ'),
      pack: $('#sim-pack'), ref: $('#sim-ref'),
      gross: $('#sim-gross'), calc: $('#sim-calc'), roy: $('#sim-roy'), net: $('#sim-net')
    };
    function royalties(totens) {
      return (ROY_BASE * 100 + Math.max(0, totens - ROY_INCLUDED) * ROY_EXTRA * 100) / 100;
    }
    function render() {
      var gross = sim.ads * sim.pack;
      var roy = royalties(sim.totens);
      el.totens.forEach(function (b) {
        var on = Number(b.dataset.value) === sim.totens;
        b.setAttribute('aria-checked', String(on));
        b.tabIndex = on ? 0 : -1;
      });
      el.quick.forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.dataset.value) === sim.ads)); });
      el.range.value = sim.ads;
      el.range.style.setProperty('--pct', (sim.ads / CAP * 100) + '%');
      el.adsOut.innerHTML = '<b>' + sim.ads + '</b> / ' + CAP;
      el.occ.textContent = 'Ocupação indicativa: ' + Math.round(sim.ads / CAP * 100) + '% da capacidade de referência de ' + CAP + ' anunciantes por tela.';
      el.ref.textContent = 'Referência para ' + sim.totens + ' totens: ' + brl(PACKS[sim.totens]) + ' (tabela histórica de pacotes, não é preço garantido).';
      el.gross.textContent = brl(gross);
      el.calc.textContent = sim.ads + ' anunciantes × ' + brl(sim.pack);
      el.roy.textContent = '− ' + brl(roy);
      el.net.textContent = brl(gross - roy);
    }
    function escolheTotens(b) {
      sim.totens = Number(b.dataset.value);
      sim.pack = PACKS[sim.totens];
      el.pack.value = sim.pack;
      render();
    }
    el.totens.forEach(function (b, i) {
      b.addEventListener('click', function () { escolheTotens(b); });
      b.addEventListener('keydown', function (e) {
        var passo = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? -1 : 0;
        if (!passo) return;
        e.preventDefault();
        var prox = el.totens[(i + passo + el.totens.length) % el.totens.length];
        escolheTotens(prox);
        prox.focus();
      });
    });
    el.quick.forEach(function (b) {
      b.addEventListener('click', function () { sim.ads = Number(b.dataset.value); render(); });
    });
    el.range.addEventListener('input', function () { sim.ads = Number(el.range.value); render(); });
    el.pack.addEventListener('input', function () {
      var v = Number(el.pack.value);
      sim.pack = isFinite(v) && v > 0 ? Math.round(v) : 0;
      render();
    });
    render();
  })();

  /* ---------- Galeria (mesma da LP): carrossel que anda sozinho, arrasta, pausa no mouse; foto ampliada no clique ---------- */
  var trilhoGaleria = $('.marquee__track');
  if (trilhoGaleria) {
    // cópias inseridas como HTML (e não com cloneNode): assim o loading="lazy" das fotos continua valendo
    $$('.galeria__item', trilhoGaleria).forEach(function (item) {
      trilhoGaleria.insertAdjacentHTML('beforeend', item.outerHTML);
      var copia = trilhoGaleria.lastElementChild;
      copia.setAttribute('aria-hidden', 'true');
      copia.tabIndex = -1;
    });
    setupMarquee(trilhoGaleria);
  }
  function setupMarquee(track) {
    var box = track.parentElement;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { box.style.overflowX = 'auto'; return; }

    var SPEED = 60;                 // px por segundo: 1 px por quadro numa tela comum de 60 Hz
    var half = track.children.length / 2;
    var loop = 0, pos = 0, last = 0, raf = 0;
    var visible = true, hover = false, dragging = false, moved = false, startX = 0, startPos = 0;

    function measure() {
      loop = track.children[half].offsetLeft - track.children[0].offsetLeft;
    }
    function paint() {
      var dpr = window.devicePixelRatio || 1;
      var x = Math.round(pos * dpr) / dpr;          // encaixa no pixel físico da tela
      track.style.transform = 'translate3d(' + -x + 'px, 0, 0)';
    }
    function wrap() {
      if (!loop) return;
      pos %= loop;
      if (pos < 0) pos += loop;
    }
    // Mede o ritmo da tela nos primeiros quadros e fixa um passo inteiro de pixel físico:
    // o mesmo passo em todos os quadros é o que deixa o movimento liso.
    var step = 1, every = 1, tick = 0, samples = [];
    function calibrate(dt) {
      if (samples.length >= 20) return;
      samples.push(dt);
      var avg = samples.reduce(function (a, b) { return a + b; }, 0) / samples.length;
      var dpr = window.devicePixelRatio || 1;
      var raw = SPEED * avg / 1000 * dpr;          // pixels físicos por quadro
      // telas de 120/144 Hz: 1 pixel a cada 2 quadros, para não acelerar
      every = raw >= 0.75 ? 1 : Math.round(1 / raw);
      step = Math.max(1, Math.round(raw * every)) / dpr;
    }
    window.addEventListener('resize', function () { samples = []; });

    function frame(now) {
      raf = 0;
      var dt = last ? Math.min(now - last, 64) : 0;  // evita salto depois de trocar de aba
      last = now;
      if (dt) calibrate(dt);
      if (!hover && !dragging && dt && ++tick % every === 0) { pos += step; wrap(); paint(); }
      run();
    }
    function run() {
      if (!raf && visible) raf = requestAnimationFrame(frame);
      if (!visible) last = 0;
    }

    measure();
    window.addEventListener('load', measure);
    window.addEventListener('resize', measure);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; last = 0; run(); }).observe(box);
    }
    run();

    // Pausa com o mouse em cima (só mouse; toque não conta)
    box.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hover = true; });
    box.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { hover = false; last = 0; } });

    // Arrastar
    box.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      dragging = true; moved = false; startX = e.clientX; startPos = pos;
      box.classList.add('is-dragging');
    });
    box.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 6) { moved = true; box.setPointerCapture(e.pointerId); }
      if (!moved) return;
      pos = startPos - dx; wrap(); paint();
    });
    function end() {
      if (!dragging) return;
      dragging = false; last = 0;
      box.classList.remove('is-dragging');
    }
    box.addEventListener('pointerup', end);
    box.addEventListener('pointercancel', end);
    // Depois de arrastar, o clique não abre a foto
    box.addEventListener('click', function (e) {
      if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; }
    }, true);
  }
  var lightbox = $('#lightbox');
  if (lightbox && lightbox.showModal) {
    var lbImg = $('img', lightbox);
    var origem = null;
    $$('.galeria__item').forEach(function (item) {
      item.addEventListener('click', function () {
        var thumb = $('img', item);
        origem = item;
        lbImg.src = item.dataset.full;
        lbImg.alt = thumb.alt;
        lightbox.showModal();
        $('.modal__fechar', lightbox).focus();
      });
    });
    $('.modal__fechar', lightbox).addEventListener('click', function () { lightbox.close(); });
    lightbox.addEventListener('click', function (e) { if (e.target === lightbox) lightbox.close(); });
    lightbox.addEventListener('close', function () {
      lbImg.removeAttribute('src');
      if (origem && origem.getAttribute('aria-hidden') !== 'true') origem.focus({ preventScroll: true });
    });
  }

  /* ---------- Botão flutuante de WhatsApp: formulário flutuante ---------- */
  var modalForm = $('#modal-form');
  if (modalForm) {
    $$('[data-abrir-form]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (!modalForm.showModal) { irParaForm(); return; }
        modalForm.showModal();
        document.documentElement.classList.add('trava-rolagem');
        var p = $('input', modalForm);
        if (p) p.focus();
        if (window.fbq) fbq('trackCustom', 'AbrirFormulario');
      });
    });
    modalForm.addEventListener('close', function () { document.documentElement.classList.remove('trava-rolagem'); });
  }

  /* ---------- CTAs levam ao formulario do topo ---------- */
  function irParaForm(e) {
    if (e) e.preventDefault();
    var aberto = $('dialog[open]');
    if (aberto) aberto.close();
    // mede a posicao natural do card (no computador ele e sticky)
    var pos = formTopo.style.position;
    formTopo.style.position = 'static';
    var alvo = formTopo.getBoundingClientRect().top + window.scrollY - (topo ? topo.offsetHeight : 0) - 16;
    formTopo.style.position = pos;
    alvo = Math.max(0, alvo);
    var nome = $('input', formTopo);
    var feito = false;
    function chegou() {
      if (feito) return;
      feito = true;
      window.removeEventListener('scrollend', chegou);
      if (nome) nome.focus({ preventScroll: true });
      if (!reduz) {
        formTopo.classList.remove('is-destaque');
        void formTopo.offsetWidth;
        formTopo.classList.add('is-destaque');
        setTimeout(function () { formTopo.classList.remove('is-destaque'); }, 1300);
      }
    }
    if (Math.abs(window.scrollY - alvo) < 4) { chegou(); }
    else {
      if ('onscrollend' in window) window.addEventListener('scrollend', chegou);
      window.scrollTo({ top: alvo, behavior: reduz ? 'auto' : 'smooth' });
      // reserva para navegadores sem scrollend
      var tentativas = 0;
      (function espera() {
        if (feito) return;
        if (Math.abs(window.scrollY - alvo) < 4 || ++tentativas > 10) chegou();
        else setTimeout(espera, 200);
      })();
    }
    if (window.fbq) fbq('trackCustom', 'IrFormulario');
  }
  $$('[data-ir-form]').forEach(function (a) { a.addEventListener('click', irParaForm); });

  $$('dialog.modal').forEach(function (d) {
    $$('[data-fechar]', d).forEach(function (b) { b.addEventListener('click', function () { d.close(); }); });
    // fecha ao clicar fora da caixa
    d.addEventListener('click', function (e) {
      if (e.target !== d) return;
      var r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
    });
  });

  /* ---------- Máscara de WhatsApp ---------- */
  function mascara(v) {
    var d = v.replace(/\D/g, '');
    if (d.length > 11 && d.indexOf('55') === 0) d = d.slice(2);
    if (d.charAt(0) === '0') d = d.slice(1);
    d = d.slice(0, 11);
    if (d.length <= 2) return d.length ? '(' + d : '';
    if (d.length <= 6) return '(' + d.slice(0, 2) + ') ' + d.slice(2);
    if (d.length <= 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
  }
  $$('[data-mascara-tel]').forEach(function (i) {
    i.addEventListener('input', function () { i.value = mascara(i.value); });
  });

  /* ---------- Lista personalizada (capital de investimento) ---------- */
  var uid = 0;
  $$('select[data-lista]').forEach(function (select) {
    var id = 'lista-' + (++uid);
    var box = document.createElement('div'); box.className = 'pcs';
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'pcs-trigger';
    btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', id);
    var label = $('label[for="' + select.id + '"]');
    if (label) { label.htmlFor = id + '-btn'; btn.id = id + '-btn'; }
    var txt = document.createElement('span'); btn.appendChild(txt);
    btn.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><use href="#i-chev"/></svg>');
    var list = document.createElement('ul'); list.className = 'pcs-list'; list.id = id; list.setAttribute('role', 'listbox');
    if (label) list.setAttribute('aria-label', label.textContent.trim());
    var itens = Array.prototype.map.call(select.options, function (o, i) {
      var li = document.createElement('li');
      li.className = 'pcs-option'; li.id = id + '-' + i; li.setAttribute('role', 'option');
      li.textContent = o.textContent;
      li.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><use href="#i-check"/></svg>');
      li.addEventListener('mousedown', function (e) { e.preventDefault(); });
      li.addEventListener('mousemove', function () { marca(i); });
      li.addEventListener('click', function () { escolhe(i); fecha(); });
      list.appendChild(li);
      return li;
    });
    var ativo = select.selectedIndex;
    function mostra() {
      txt.textContent = select.options[select.selectedIndex].textContent;
      itens.forEach(function (li, i) { li.setAttribute('aria-selected', i === select.selectedIndex ? 'true' : 'false'); });
    }
    function marca(i) {
      ativo = Math.max(0, Math.min(itens.length - 1, i));
      itens.forEach(function (li, j) { li.classList.toggle('is-active', j === ativo); });
      btn.setAttribute('aria-activedescendant', itens[ativo].id);
    }
    function escolhe(i) {
      if (select.selectedIndex !== i) {
        select.selectedIndex = i;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
      mostra();
    }
    function aberto() { return box.classList.contains('is-open'); }
    function abre() { box.classList.add('is-open'); btn.setAttribute('aria-expanded', 'true'); marca(select.selectedIndex); }
    function fecha() { box.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); btn.removeAttribute('aria-activedescendant'); }
    btn.addEventListener('click', function () { aberto() ? fecha() : abre(); });
    btn.addEventListener('keydown', function (e) {
      if (!aberto()) {
        if (['ArrowDown', 'ArrowUp', 'Enter', ' '].indexOf(e.key) > -1) { e.preventDefault(); abre(); }
        return;
      }
      switch (e.key) {
        case 'ArrowDown': e.preventDefault(); marca(ativo + 1); break;
        case 'ArrowUp': e.preventDefault(); marca(ativo - 1); break;
        case 'Home': e.preventDefault(); marca(0); break;
        case 'End': e.preventDefault(); marca(itens.length - 1); break;
        case 'Enter': case ' ': e.preventDefault(); escolhe(ativo); fecha(); break;
        case 'Escape': e.preventDefault(); e.stopPropagation(); fecha(); break;
        case 'Tab': escolhe(ativo); fecha(); break;
      }
    });
    btn.addEventListener('blur', function () { setTimeout(function () { if (document.activeElement !== btn) fecha(); }, 150); });
    document.addEventListener('pointerdown', function (e) { if (!box.contains(e.target)) fecha(); });
    select.addEventListener('change', mostra);
    select.form && select.form.addEventListener('reset', function () { setTimeout(mostra, 0); });
    // Esc dentro do popup fecha a lista antes do popup
    var dlg = select.closest('dialog');
    if (dlg) dlg.addEventListener('cancel', function (e) { if (aberto()) { e.preventDefault(); fecha(); } });
    select.classList.add('pcs-native'); select.tabIndex = -1; select.setAttribute('aria-hidden', 'true');
    select.parentNode.insertBefore(box, select);
    box.appendChild(select); box.appendChild(btn); box.appendChild(list);
    mostra();
  });

  /* ---------- Atribuição: primeira origem por 30 dias (mesma chave da LP atual) ---------- */
  var ATTR_KEY = '4c_attribution';
  var ATTR_TTL = 30 * 24 * 60 * 60 * 1000;
  var ATTR_FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id', 'gclid', 'fbclid', 'gbraid', 'wbraid', 'msclkid'];
  function leAtribuicao() {
    try {
      var salvo = JSON.parse(localStorage.getItem(ATTR_KEY) || 'null');
      if (salvo && Date.now() - salvo.at < ATTR_TTL) return salvo.data;
    } catch (e) {}
    return null;
  }
  (function guardaAtribuicao() {
    var params = new URLSearchParams(location.search);
    var data = {};
    ATTR_FIELDS.forEach(function (k) { var v = params.get(k); if (v) data[k] = v.slice(0, 500); });
    if (!Object.keys(data).length || leAtribuicao()) return;
    data.landing_page = location.pathname;
    data.landing_url = location.href.split('#')[0].slice(0, 500);
    data.landing_referrer = (document.referrer || '').slice(0, 500);
    data.first_visit_at = new Date().toISOString();
    try { localStorage.setItem(ATTR_KEY, JSON.stringify({ at: Date.now(), data: data })); } catch (e) {}
  })();

  /* ---------- Dados da Meta para a API de Conversões (igual a js/tracking.js da LP) ---------- */
  function cookie(nome) {
    var m = document.cookie.match(new RegExp('(?:^|; )' + nome + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  }
  function contextoMeta() {
    if (window.FourChargeTrack && window.FourChargeTrack.metaContext) return window.FourChargeTrack.metaContext();
    // a v2 carrega o Pixel direto (sem banner de cookies), como o site antigo
    var ativo = typeof window.fbq === 'function';
    var fbc = cookie('_fbc');
    if (!fbc) {
      var clique = new URLSearchParams(location.search).get('fbclid') || (leAtribuicao() || {}).fbclid;
      if (clique) fbc = 'fb.1.' + Date.now() + '.' + clique;
    }
    return {
      ads_consent: ativo,
      fbp: ativo ? cookie('_fbp') : '',
      fbc: ativo ? fbc : '',
      user_agent: navigator.userAgent.slice(0, 500),
      event_source_url: location.href.split('#')[0].slice(0, 500)
    };
  }

  /* ---------- Eventos (mesmos nomes da LP atual) ---------- */
  // etapa "contato": dataLayer lead_contact + Pixel Lead; "completo": lead_submitted + CompleteRegistration.
  // Chama "pronto" quando o GTM confirma, ou em no máximo 1,5 s.
  function marcaLead(etapa, dados, pronto) {
    var feito = false;
    function fim() { if (!feito) { feito = true; if (pronto) pronto(); } }
    // rastreio adiado: garante que GTM e Pixel comecem a carregar agora (normalmente já carregaram na 1ª interação)
    if (typeof window.carregaRastreio === 'function') window.carregaRastreio();
    var dl = window.dataLayer = window.dataLayer || [];
    var gtm = !!(window.google_tag_manager);
    var ev = { event: etapa === 'contato' ? 'lead_contact' : 'lead_submitted', lead_type: 'franquia', lead_id: dados.lead_id,
      lead_stage: etapa, capital: dados.capital || '', timeline: dados.timeline || '', formulario: dados.origem || '' };
    if (pronto && gtm) { ev.eventCallback = fim; ev.eventTimeout = 1500; }
    dl.push(ev);
    if (typeof window.fbq === 'function') {
      var props = { content_name: 'Franquia 4 Charge' };
      if (etapa === 'completo') window.fbq('track', 'CompleteRegistration', props, { eventID: dados.lead_id + '-completo' });
      else window.fbq('track', 'Lead', props, { eventID: dados.lead_id + '-contato' });
    }
    if (pronto) setTimeout(fim, gtm || window.carregaRastreio ? 1500 : 400);
  }

  function enviaLead(dados) {
    if (!ENDPOINT) {
      console.info('[v2-2026] localhost: envio simulado para /api/lead', dados);
      return Promise.resolve();
    }
    return fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dados) })
      .then(function (r) {
        if (r.ok) return;
        return r.json().catch(function () { return {}; }).then(function (j) { throw new Error(j.error || 'HTTP ' + r.status); });
      });
  }
  function novoLeadId() { return 'lead-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); }

  /* ---------- Erros por campo ---------- */
  function erroCampo(input, msg) {
    var campo = input.closest('.campo');
    campo.classList.add('is-erro');
    var span = $('.campo__erro', campo);
    if (!span) { span = document.createElement('span'); span.className = 'campo__erro'; span.id = (input.id || input.name) + '-erro'; campo.appendChild(span); }
    span.textContent = msg;
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', span.id);
  }
  function limpaErro(input) {
    var campo = input.closest('.campo');
    if (!campo) return;
    campo.classList.remove('is-erro');
    var span = $('.campo__erro', campo); if (span) span.remove();
    input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby');
  }
  function foca(el) {
    // listas personalizadas: foca o botão que as abre
    var alvo = el.classList && el.classList.contains('pcs-native') ? $('.pcs-trigger', el.closest('.pcs')) : el;
    if (alvo && alvo.focus) alvo.focus();
  }
  function aoDigitarLimpa(form) {
    form.addEventListener('input', function (e) { if (e.target.closest('.is-erro')) limpaErro(e.target); });
    form.addEventListener('change', function (e) {
      var c = e.target.closest('.campo.is-erro');
      if (c) $$('input, select', c).forEach(limpaErro);
    });
  }
  function botaoEnviando(btn, sim) {
    var txt = $('span', btn);
    if (sim) { btn.dataset.original = txt.textContent; txt.textContent = 'Enviando…'; btn.disabled = true; }
    else { txt.textContent = btn.dataset.original || txt.textContent; btn.disabled = false; }
  }

  /* ---------- Etapa 1: formulário do topo e popup ---------- */
  function validaContato(form) {
    var ok = true, primeiro = null;
    var nome = form.elements['form_fields[nome]'], email = form.elements['form_fields[email]'], tel = form.elements['form_fields[telefone]'];
    [nome, email, tel].forEach(limpaErro);
    if (nome.value.trim().length < 2) { erroCampo(nome, 'Digite seu nome.'); ok = false; primeiro = primeiro || nome; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) { erroCampo(email, 'Digite um e-mail válido.'); ok = false; primeiro = primeiro || email; }
    var dig = tel.value.replace(/\D/g, '');
    if (dig.length < 10 || dig.length > 11) { erroCampo(tel, 'Digite o WhatsApp com DDD.'); ok = false; primeiro = primeiro || tel; }
    if (primeiro) primeiro.focus();
    return ok;
  }
  $$('form.form-lead').forEach(function (form) {
    aoDigitarLimpa(form);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var status = $('.form-status', form), btn = $('button[type="submit"]', form);
      status.className = 'form-status'; status.textContent = '';
      if (!validaContato(form)) return;

      var leadId = novoLeadId();
      var contato = {
        lead_id: leadId,
        name: form.elements['form_fields[nome]'].value.trim(),
        email: form.elements['form_fields[email]'].value.trim(),
        phone: form.elements['form_fields[telefone]'].value.trim(),
        capital: form.elements['form_fields[Estado]'].value,
        origem: form.dataset.origem || ''
      };
      var dados = Object.assign({
        lead_id: leadId,
        stage: 'contato',
        event_id: leadId + '-contato',
        name: contato.name, email: contato.email, phone: contato.phone, capital: contato.capital,
        consent: true,
        attribution: leAtribuicao(),
        referrer: document.referrer || null,
        page_path: location.pathname,
        sent_at: new Date().toISOString()
      }, contextoMeta());

      botaoEnviando(btn, true);
      enviaLead(dados).then(function () {
        try { sessionStorage.setItem(CHAVE_ETAPA, JSON.stringify(contato)); } catch (err) {}
        marcaLead('contato', contato, function () {
          location.href = (ENDPOINT ? 'etapa-2' : 'etapa-2.html') + '?lid=' + encodeURIComponent(leadId);
        });
      }).catch(function () {
        status.classList.add('is-erro');
        status.textContent = 'Não foi possível enviar agora. Confira sua conexão e tente de novo em instantes.';
        botaoEnviando(btn, false);
      });
    });
  });

  /* ---------- Etapa 2 (etapa-2.html) ---------- */
  var form2 = $('form.form-etapa2');
  if (form2) (function () {
    var lid = new URLSearchParams(location.search).get('lid') || '';
    var contato = null;
    try { contato = JSON.parse(sessionStorage.getItem(CHAVE_ETAPA) || 'null'); } catch (e) {}
    if (contato && lid && contato.lead_id !== lid) contato = null;
    if (!contato || !contato.lead_id) { location.replace('./#formulario'); return; }

    var nome = $('[data-nome]');
    if (nome) nome.textContent = contato.name.split(/\s+/)[0];
    aoDigitarLimpa(form2);

    var UF = { 'ACRE': 'AC', 'ALAGOAS': 'AL', 'AMAPÁ': 'AP', 'AMAZONAS': 'AM', 'BAHIA': 'BA', 'CEARÁ': 'CE', 'DISTRITO FEDERAL': 'DF',
      'ESPÍRITO SANTO': 'ES', 'GOIÁS': 'GO', 'MARANHÃO': 'MA', 'MATO GROSSO': 'MT', 'MATO GROSSO DO SUL': 'MS', 'MINAS GERAIS': 'MG',
      'PARÁ': 'PA', 'PARAÍBA': 'PB', 'PARANÁ': 'PR', 'PERNAMBUCO': 'PE', 'PIAUÍ': 'PI', 'RIO DE JANEIRO': 'RJ', 'RIO GRANDE DO NORTE': 'RN',
      'RIO GRANDE DO SUL': 'RS', 'RONDÔNIA': 'RO', 'RORAIMA': 'RR', 'SANTA CATARINA': 'SC', 'SÃO PAULO': 'SP', 'SERGIPE': 'SE', 'TOCANTINS': 'TO' };

    function valor(nomeCampo) {
      var el = form2.elements[nomeCampo];
      if (!el) return '';
      if (el.length && !el.tagName) { var marcado = Array.prototype.filter.call(el, function (r) { return r.checked; })[0]; return marcado ? marcado.value : ''; }
      return String(el.value || '').trim();
    }
    var REGRAS = [
      ['estado', 'Selecione o seu estado.'],
      ['cidade', 'Digite a cidade de seu interesse.'],
      ['momento', 'Escolha quando pretende iniciar.'],
      ['empresario', 'Responda se já é empresário.'],
      ['conheceu', 'Conte onde nos conheceu.']
    ];
    function validaEtapa2() {
      var primeiro = null;
      REGRAS.forEach(function (r) {
        var el = form2.elements[r[0]];
        var alvo = el.length && !el.tagName ? el[0] : el;
        limpaErro(alvo);
        var v = valor(r[0]);
        if (!v || (r[0] === 'cidade' && v.length < 2)) { erroCampo(alvo, r[1]); primeiro = primeiro || alvo; }
      });
      if (primeiro) foca(primeiro);
      return !primeiro;
    }

    form2.addEventListener('submit', function (e) {
      e.preventDefault();
      var status = $('.form-status', form2), btn = $('button[type="submit"]', form2);
      status.className = 'form-status'; status.textContent = '';
      if (!validaEtapa2()) return;

      var respostas = {
        estado: valor('estado'),
        cidade: valor('cidade'),
        momento: valor('momento'),
        empresario: valor('empresario'),
        conheceu: valor('conheceu')
      };
      var uf = UF[respostas.estado] || respostas.estado;
      var dados = Object.assign({
        lead_id: contato.lead_id,
        stage: 'completo',
        event_id: contato.lead_id + '-completo',
        name: contato.name, email: contato.email, phone: contato.phone, capital: contato.capital,
        city: respostas.cidade + '/' + uf,
        timeline: respostas.momento,
        answers: respostas,
        consent: true,
        attribution: leAtribuicao(),
        referrer: document.referrer || null,
        page_path: location.pathname,
        sent_at: new Date().toISOString()
      }, contextoMeta());

      botaoEnviando(btn, true);
      enviaLead(dados).then(function () {
        marcaLead('completo', { lead_id: contato.lead_id, capital: contato.capital, timeline: respostas.momento, origem: 'etapa-2' }, function () {
          try { sessionStorage.removeItem(CHAVE_ETAPA); } catch (err) {}
          location.href = OBRIGADO;
        });
      }).catch(function () {
        status.classList.add('is-erro');
        status.textContent = 'Não foi possível enviar agora. Confira sua conexão e tente de novo em instantes.';
        botaoEnviando(btn, false);
      });
    });
  })();

  /* ---------- Ano no rodapé ---------- */
  var ano = $('[data-ano]'); if (ano) ano.textContent = new Date().getFullYear();
})();
