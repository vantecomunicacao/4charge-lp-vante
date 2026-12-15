(function () {
  'use strict';

  // Endereço que recebe os leads: a função da Vercel em api/lead.js.
  // No computador (localhost) não há função, então o formulário só simula o envio.
  var FORM_ENDPOINT = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? '' : '/api/lead';

  var brl = function (n) {
    return 'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  };

  /* Vídeos (Bunny Stream): o player só carrega no clique */
  function playerUrl(library, video) {
    return 'https://player.mediadelivery.net/embed/' + encodeURIComponent(library) + '/' + encodeURIComponent(video) +
      '?autoplay=true&preload=true&responsive=true';
  }
  function iframe(library, video, title) {
    var f = document.createElement('iframe');
    f.src = playerUrl(library, video);
    f.title = title;
    f.allow = 'accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    return f;
  }
  document.querySelectorAll('.video').forEach(function (box) {
    box.querySelector('.video__play').addEventListener('click', function () {
      box.appendChild(iframe(box.dataset.library, box.dataset.video, box.dataset.title));
      box.classList.add('is-playing');
    });
  });

  var modal = document.getElementById('video-modal');
  var frame = modal.querySelector('.modal__frame');
  function closeModal() { frame.innerHTML = ''; if (modal.open) modal.close(); }
  document.querySelectorAll('.js-modal-video').forEach(function (btn) {
    btn.addEventListener('click', function () {
      frame.innerHTML = '';
      frame.appendChild(iframe(btn.dataset.library, btn.dataset.video, btn.dataset.title));
      modal.showModal();
    });
  });
  modal.querySelector('.modal__close').addEventListener('click', closeModal);
  modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
  modal.addEventListener('close', function () { frame.innerHTML = ''; });

  /* Simulador: mesmas regras da 4charge.com.br/franquia */
  var PACKS = { 3: 290, 5: 390, 10: 690 };
  var CAP = 30;
  var ROY_BASE = 390, ROY_INCLUDED = 6, ROY_EXTRA = 39.9;
  var sim = { totens: 3, ads: 10, pack: 290 };

  var el = {
    totens: document.querySelectorAll('[data-sim="totens"] button'),
    quick: document.querySelectorAll('[data-sim="ads-quick"] button'),
    range: document.getElementById('sim-ads'),
    adsOut: document.getElementById('sim-ads-out'),
    occ: document.getElementById('sim-occ'),
    pack: document.getElementById('sim-pack'),
    ref: document.getElementById('sim-ref'),
    gross: document.getElementById('sim-gross'),
    calc: document.getElementById('sim-calc'),
    roy: document.getElementById('sim-roy'),
    net: document.getElementById('sim-net')
  };

  function royalties(totens) {
    return (ROY_BASE * 100 + Math.max(0, totens - ROY_INCLUDED) * ROY_EXTRA * 100) / 100;
  }

  function render() {
    var gross = sim.ads * sim.pack;
    var roy = royalties(sim.totens);
    el.totens.forEach(function (b) { b.setAttribute('aria-checked', String(Number(b.dataset.value) === sim.totens)); });
    el.quick.forEach(function (b) { b.classList.toggle('is-on', Number(b.dataset.value) === sim.ads); });
    el.range.value = sim.ads;
    el.adsOut.innerHTML = '<b>' + sim.ads + '</b> / ' + CAP;
    el.occ.textContent = 'Ocupação indicativa: ' + Math.round(sim.ads / CAP * 100) + '% da capacidade de referência de ' + CAP + ' anunciantes por tela.';
    el.ref.textContent = 'Referência para ' + sim.totens + ' totens: ' + brl(PACKS[sim.totens]) + ' (tabela histórica de pacotes, não é preço garantido).';
    el.gross.textContent = brl(gross);
    el.calc.textContent = sim.ads + ' anunciantes × ' + brl(sim.pack);
    el.roy.textContent = '− ' + brl(roy);
    el.net.textContent = brl(gross - roy);
  }

  el.totens.forEach(function (b) {
    b.addEventListener('click', function () {
      sim.totens = Number(b.dataset.value);
      sim.pack = PACKS[sim.totens];
      el.pack.value = sim.pack;
      render();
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

  /* Atribuição: guarda a primeira origem por 30 dias */
  var ATTR_KEY = '4c_attribution';
  var ATTR_TTL = 30 * 24 * 60 * 60 * 1000;
  var ATTR_FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id', 'gclid', 'fbclid', 'gbraid', 'wbraid', 'msclkid'];

  function readAttribution() {
    try {
      var saved = JSON.parse(localStorage.getItem(ATTR_KEY) || 'null');
      if (saved && Date.now() - saved.at < ATTR_TTL) return saved.data;
    } catch (e) { /* armazenamento indisponível */ }
    return null;
  }
  (function captureAttribution() {
    var params = new URLSearchParams(location.search);
    var data = {};
    ATTR_FIELDS.forEach(function (k) { var v = params.get(k); if (v) data[k] = v.slice(0, 500); });
    if (!Object.keys(data).length || readAttribution()) return;
    data.landing_page = location.pathname;
    data.landing_url = location.href.split('#')[0].slice(0, 500);
    data.landing_referrer = (document.referrer || '').slice(0, 500);
    data.first_visit_at = new Date().toISOString();
    try { localStorage.setItem(ATTR_KEY, JSON.stringify({ at: Date.now(), data: data })); } catch (e) { /* ignora */ }
  })();

  window.FourCharge = { endpoint: FORM_ENDPOINT, readAttribution: readAttribution };

  /* Galeria: duplica as fotos para o carrossel girar sem emenda */
  var track = document.querySelector('.marquee__track');
  if (track) {
    Array.prototype.slice.call(track.children).forEach(function (item) {
      var copy = item.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      copy.tabIndex = -1;
      track.appendChild(copy);
    });
    setupMarquee(track);
  }

  /* Carrossel da galeria: anda sozinho e pode ser arrastado (dedo ou mouse).
     Cada quadro anda um número inteiro de pixels da tela: mover em frações de pixel
     é o que dava a sensação de "travado". Para quando sai da tela, então não pesa. */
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

  /* Galeria: foto ampliada */
  var lightbox = document.getElementById('lightbox');
  if (lightbox) {
    var lbImg = lightbox.querySelector('img');
    document.querySelectorAll('.gallery__item').forEach(function (item) {
      item.addEventListener('click', function () {
        var thumb = item.querySelector('img');
        lbImg.src = item.dataset.full;
        lbImg.alt = thumb.alt;
        lightbox.showModal();
      });
    });
    lightbox.querySelector('.modal__close').addEventListener('click', function () { lightbox.close(); });
    lightbox.addEventListener('click', function (e) { if (e.target === lightbox) lightbox.close(); });
  }

  /* Formulário (versão normal) */
  var form = document.getElementById('lead-form');
  if (form) setupForm();
  function setupForm() {
    var phone = document.getElementById('f-phone');
    var errorBox = document.getElementById('form-error');

    phone.addEventListener('input', function () {
      // Aceita +55 e 0 na frente: tira o código do país e o zero do DDD e fica com DDD + número (até 11 dígitos).
      var d = phone.value.replace(/\D/g, '');
      if (d.length > 11 && d.indexOf('55') === 0) d = d.slice(2);
      if (d.length > 10 && d.charAt(0) === '0') d = d.slice(1);
      d = d.slice(0, 11);
      var out = d;
      if (d.length > 2) out = '(' + d.slice(0, 2) + ') ' + d.slice(2);
      if (d.length > 7) out = '(' + d.slice(0, 2) + ') ' + d.slice(2, d.length - 4) + '-' + d.slice(-4);
      phone.value = out;
    });

    function showError(msg, field) {
      errorBox.textContent = msg;
      errorBox.hidden = false;
      if (field) { field.classList.add('is-invalid'); field.focus(); }
    }

    form.addEventListener('input', function (e) {
      e.target.classList.remove('is-invalid');
      errorBox.hidden = true;
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var required = form.querySelectorAll('[required]');
      for (var i = 0; i < required.length; i++) {
        var f = required[i];
        if (f.type === 'checkbox' ? !f.checked : !f.value.trim()) {
          return showError(f.type === 'checkbox' ? 'Para enviar, marque a autorização de contato.' : 'Preencha todos os campos obrigatórios.', f);
        }
      }
      if (!form.email.checkValidity()) return showError('Confira o e-mail informado.', form.email);
      if (phone.value.replace(/\D/g, '').length < 10) return showError('Informe o WhatsApp com DDD.', phone);

      var leadId = 'lead-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
      var payload = Object.assign({
        lead_id: leadId,
        stage: 'unico',
        event_id: leadId + '-unico',
        name: form.elements.namedItem('name').value.trim(),
        email: form.email.value.trim(),
        phone: phone.value.trim(),
        city: form.city.value.trim(),
        capital: form.capital.value,
        timeline: form.timeline.value,
        sales_xp: form.sales_xp.value,
        consent: true,
        attribution: readAttribution(),
        referrer: document.referrer || null,
        page_path: location.pathname,
        sent_at: new Date().toISOString()
      }, window.FourChargeTrack ? window.FourChargeTrack.metaContext() : {});

      var btn = form.querySelector('[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Enviando…';

      var send = FORM_ENDPOINT
        ? fetch(FORM_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
            .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); })
        : Promise.resolve(console.info('FORM_ENDPOINT vazio: lead não enviado.', payload));

      send.then(function () {
        var go = function () { location.href = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'obrigado.html' : '/obrigado'; };
        if (window.FourChargeTrack) window.FourChargeTrack.lead('unico', payload, go);
        else go();
      }).catch(function () {
        showError('Erro ao enviar. Tente novamente.');
      }).finally(function () {
        btn.disabled = false;
        btn.textContent = 'Solicitar apresentação';
      });
    });

  }

  /* Botão fixo: aparece depois do hero e some perto do formulário */
  var sticky = document.getElementById('sticky-cta');
  var hero = document.querySelector('.hero');
  var cta = document.getElementById('apresentacao');
  var heroGone = false, ctaNear = false;
  function updateSticky() { sticky.classList.toggle('is-visible', heroGone && !ctaNear); }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { heroGone = !es[0].isIntersecting; updateSticky(); }).observe(hero);
    new IntersectionObserver(function (es) { ctaNear = es[0].isIntersecting; updateSticky(); }).observe(cta);
  }

  /* Fotos: aparecem com fade quando terminam de carregar (a capa do vídeo do topo não espera) */
  document.querySelectorAll('main img:not([fetchpriority="high"])').forEach(function (img) {
    if (img.complete && img.naturalWidth) return;
    img.classList.add('fade');
    var show = function () { img.classList.add('is-loaded'); };
    img.addEventListener('load', show, { once: true });
    img.addEventListener('error', show, { once: true });
  });
})();
