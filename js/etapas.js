// LP principal com formulário em etapas (index.html).
// Depende de main.js, que define o endereço dos leads e a atribuição.
// Ordem: 1) contato  2) capital  3) cidade e prazo.
(function () {
  'use strict';

  var modal = document.getElementById('lead-modal');
  var form = document.getElementById('lead-steps');
  var startForm = document.getElementById('start-form');
  var steps = form.querySelectorAll('.lm-step');
  var count = form.querySelector('.lm-count b');
  var bar = form.querySelector('.lm-bar span');
  var back = form.querySelector('.lm-back');
  var current = 1;
  var started = false;
  var contactSent = false;
  var leadId = 'lead-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);

  window.dataLayer = window.dataLayer || [];
  function track(event, data) {
    var e = { event: event };
    for (var k in data) e[k] = data[k];
    window.dataLayer.push(e);
  }

  function field(f, name) { return f.elements.namedItem(name); }

  function showError(box, msg, input) {
    box.textContent = msg;
    box.hidden = false;
    if (input) { input.classList.add('is-invalid'); input.focus(); }
  }
  function clearOnInput(f) {
    f.addEventListener('input', function (e) {
      e.target.classList.remove('is-invalid');
      f.querySelectorAll('.form-error').forEach(function (b) { b.hidden = true; });
    });
  }
  clearOnInput(form);
  clearOnInput(startForm);

  function maskPhone(input) {
    input.addEventListener('input', function () {
      // Aceita +55 e 0 na frente: tira o código do país e o zero do DDD e fica com DDD + número (até 11 dígitos).
      var d = input.value.replace(/\D/g, '');
      if (d.length > 11 && d.indexOf('55') === 0) d = d.slice(2);
      if (d.length > 10 && d.charAt(0) === '0') d = d.slice(1);
      d = d.slice(0, 11);
      var out = d;
      if (d.length > 2) out = '(' + d.slice(0, 2) + ') ' + d.slice(2);
      if (d.length > 7) out = '(' + d.slice(0, 2) + ') ' + d.slice(2, d.length - 4) + '-' + d.slice(-4);
      input.value = out;
    });
  }
  maskPhone(field(form, 'phone'));
  maskPhone(field(startForm, 'phone'));

  // Valida nome, WhatsApp, e-mail e aceite de qualquer um dos dois formulários
  function validContact(f, box) {
    var name = field(f, 'name'), phone = field(f, 'phone'), email = field(f, 'email'), consent = field(f, 'consent');
    if (!name.value.trim()) return showError(box, 'Informe seu nome.', name), false;
    if (phone.value.replace(/\D/g, '').length < 10) return showError(box, 'Informe o WhatsApp com DDD.', phone), false;
    if (!email.value.trim() || !email.checkValidity()) return showError(box, 'Confira o e-mail informado.', email), false;
    if (!consent.checked) return showError(box, 'Para continuar, ative o aceite de contato.', consent), false;
    return true;
  }

  function payload(stage) {
    var meta = window.FourChargeTrack ? window.FourChargeTrack.metaContext() : {};
    return Object.assign({
      lead_id: leadId,
      stage: stage,
      event_id: leadId + '-' + stage,
      name: field(form, 'name').value.trim(),
      email: field(form, 'email').value.trim(),
      phone: field(form, 'phone').value.trim(),
      city: field(form, 'city').value.trim(),
      capital: (form.querySelector('input[name="capital"]:checked') || {}).value || '',
      timeline: (form.querySelector('input[name="timeline"]:checked') || {}).value || '',
      consent: true,
      attribution: window.FourCharge.readAttribution(),
      referrer: document.referrer || null,
      page_path: location.pathname,
      sent_at: new Date().toISOString()
    }, meta);
  }

  function send(data) {
    var endpoint = window.FourCharge.endpoint;
    if (!endpoint) {
      console.info('FORM_ENDPOINT vazio: lead não enviado.', data);
      return Promise.resolve();
    }
    return fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); });
  }

  // Guarda o contato assim que ele é preenchido, para não perder quem desiste nas etapas seguintes
  function sendContact() {
    if (contactSent) return;
    contactSent = true;
    if (window.FourChargeTrack) window.FourChargeTrack.lead('contato', { lead_id: leadId });
    send(payload('contato')).catch(function () { contactSent = false; });
  }

  function showStep(n) {
    current = n;
    steps.forEach(function (s) { s.hidden = Number(s.dataset.step) !== n; });
    count.textContent = n;
    bar.style.width = (n / steps.length * 100) + '%';
    back.hidden = n === 1;
    var target = steps[n - 1].querySelector('input:not([type="radio"]):not([type="checkbox"]), h3');
    if (target) {
      if (target.tagName === 'H3') target.setAttribute('tabindex', '-1');
      target.focus();
    }
    track('form_step', { step: n });
  }

  function open(step) {
    if (!modal.open) modal.showModal();
    if (!started) { started = true; track('form_start', {}); }
    showStep(step || 1);
  }

  // Todos os botões "Receber apresentação" abrem o formulário no passo 1
  document.querySelectorAll('a[href="#apresentacao"]').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); open(1); });
  });

  // Passo 1 também aparece na faixa final: copia os dados e segue para o passo 2
  startForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validContact(startForm, startForm.querySelector('.form-error'))) return;
    ['name', 'phone', 'email'].forEach(function (k) { field(form, k).value = field(startForm, k).value; });
    field(form, 'consent').checked = true;
    sendContact();
    open(2);
  });

  form.querySelector('[data-next="2"]').addEventListener('click', function () {
    if (!validContact(form, steps[0].querySelector('.form-error'))) return;
    sendContact();
    showStep(2);
  });

  form.querySelectorAll('input[name="capital"]').forEach(function (r) {
    r.addEventListener('change', function () { setTimeout(function () { showStep(3); }, 180); });
  });

  back.addEventListener('click', function () { showStep(current - 1); });
  form.querySelector('.lm-close').addEventListener('click', function () { modal.close(); });
  modal.addEventListener('click', function (e) { if (e.target === modal) modal.close(); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (current !== 3) return;
    var box = steps[2].querySelector('.form-error');
    var city = field(form, 'city');
    if (city.value.trim().length < 3) return showError(box, 'Informe a cidade onde quer operar.', city);
    if (!form.querySelector('input[name="timeline"]:checked')) return showError(box, 'Escolha quando pretende decidir.');

    var data = payload('completo');
    var btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Enviando…';

    send(data).then(function () {
      var go = function () { location.href = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'obrigado.html' : '/obrigado'; };
      if (window.FourChargeTrack) window.FourChargeTrack.lead('completo', data, go);
      else go();
    }).catch(function () {
      showError(box, 'Erro ao enviar. Tente novamente.');
      btn.disabled = false;
      btn.textContent = 'Quero receber a apresentação';
    });
  });
})();
