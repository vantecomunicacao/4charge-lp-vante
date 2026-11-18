(function () {
  'use strict';

  // Endereço que recebe os leads (webhook do CRM, n8n, Supabase etc.).
  // Vazio: o formulário valida e mostra a confirmação, mas não envia nada.
  var FORM_ENDPOINT = '';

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
    try { localStorage.setItem(ATTR_KEY, JSON.stringify({ at: Date.now(), data: data })); } catch (e) { /* ignora */ }
  })();

  /* Formulário */
  var form = document.getElementById('lead-form');
  var phone = document.getElementById('f-phone');
  var errorBox = document.getElementById('form-error');

  phone.addEventListener('input', function () {
    var d = phone.value.replace(/\D/g, '').slice(0, 11);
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

    var payload = {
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
    };

    var btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Enviando…';

    var send = FORM_ENDPOINT
      ? fetch(FORM_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
          .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); })
      : Promise.resolve(console.info('FORM_ENDPOINT vazio: lead não enviado.', payload));

    send.then(function () {
      location.href = 'obrigado.html';
    }).catch(function () {
      showError('Erro ao enviar. Tente novamente.');
    }).finally(function () {
      btn.disabled = false;
      btn.textContent = 'Solicitar apresentação';
    });
  });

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
})();
