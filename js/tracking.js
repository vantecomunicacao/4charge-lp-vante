// Rastreio (Google via GTM e Meta Pixel), só depois do aceite de cookies (LGPD).
// Sem aceite, nenhum script de anúncio é carregado.
(function () {
  'use strict';

  // IDs da 4 Charge (os mesmos usados hoje em 4charge.com.br e na LP antiga).
  // O Google Ads e o GA4 ficam configurados dentro do GTM.
  var GTM_ID = 'GTM-PSJ8HLD';
  var META_PIXEL_ID = '5743961442300205';

  var KEY = '4c_consent';
  var VERSION = 1;
  var loaded = false;

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }

  // Consent Mode v2: tudo negado até a pessoa aceitar
  gtag('consent', 'default', {
    ad_storage: 'denied', analytics_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', wait_for_update: 500
  });

  function readChoice() {
    try {
      var c = JSON.parse(localStorage.getItem(KEY) || 'null');
      return c && c.v === VERSION ? c.choice : null;
    } catch (e) { return null; }
  }
  function saveChoice(choice) {
    try { localStorage.setItem(KEY, JSON.stringify({ v: VERSION, choice: choice, at: new Date().toISOString() })); } catch (e) { /* ignora */ }
  }

  function loadTags() {
    if (loaded) return;
    loaded = true;
    gtag('consent', 'update', {
      ad_storage: 'granted', analytics_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted'
    });

    // Google Tag Manager
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    var g = document.createElement('script');
    g.async = true;
    g.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM_ID;
    document.head.appendChild(g);

    // Meta Pixel (código padrão da Meta)
    /* eslint-disable */
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0;
      t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s) }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    /* eslint-enable */
    window.fbq('init', META_PIXEL_ID);
    window.fbq('track', 'PageView');
  }

  /* Banner de cookies: pequeno, no canto, não cobre o formulário */
  var banner;
  function showBanner() {
    if (!banner) {
      banner = document.createElement('div');
      banner.className = 'consent-banner';
      banner.setAttribute('role', 'dialog');
      banner.setAttribute('aria-label', 'Preferências de cookies');
      banner.innerHTML =
        '<p><strong>Cookies</strong> Usamos cookies do Google e da Meta para medir visitas e cadastros e melhorar nossos anúncios. ' +
        'Sem o seu aceite, nada disso é carregado. <a href="privacidade.html">Saiba mais</a></p>' +
        '<div class="consent-banner__actions">' +
        '<button type="button" class="consent-banner__no">Recusar</button>' +
        '<button type="button" class="consent-banner__yes">Aceitar</button></div>';
      document.body.appendChild(banner);
      banner.querySelector('.consent-banner__yes').addEventListener('click', function () { decide('granted'); });
      banner.querySelector('.consent-banner__no').addEventListener('click', function () { decide('denied'); });
    }
    banner.hidden = false;
    document.body.classList.add('has-consent-banner');
  }
  function hideBanner() {
    if (banner) banner.hidden = true;
    document.body.classList.remove('has-consent-banner');
  }
  function decide(choice) {
    var before = readChoice();
    saveChoice(choice);
    hideBanner();
    if (choice === 'granted') loadTags();
    // quem aceitou e depois recusou: recarrega para descarregar as tags
    else if (before === 'granted' && loaded) location.reload();
  }

  // Link "Preferências de cookies" no rodapé reabre o banner
  document.addEventListener('click', function (e) {
    var link = e.target.closest && e.target.closest('[data-consent-open]');
    if (link) { e.preventDefault(); showBanner(); }
  });

  var choice = readChoice();
  if (choice === 'granted') loadTags();
  else if (choice === null) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showBanner);
    else showBanner();
  }

  /* Eventos usados pelos formulários.
     dataLayer: o GTM recebe "lead_contact" e "lead_submitted" (mesmos nomes de 4charge.com.br).
     Meta: "Lead" quando o contato é enviado; "CompleteRegistration" quando o cadastro termina. */
  function cookie(name) {
    var m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  }

  window.FourChargeTrack = {
    // Dados que o servidor (api/lead.js) usa para a API de Conversões da Meta
    metaContext: function () {
      var granted = readChoice() === 'granted';
      var fbc = cookie('_fbc');
      if (!fbc) {
        var click = new URLSearchParams(location.search).get('fbclid');
        if (!click) { try { click = ((JSON.parse(localStorage.getItem('4c_attribution') || 'null') || {}).data || {}).fbclid; } catch (e) { click = ''; } }
        if (click) fbc = 'fb.1.' + Date.now() + '.' + click;
      }
      return {
        ads_consent: granted,
        fbp: granted ? cookie('_fbp') : '',
        fbc: granted ? fbc : '',
        user_agent: navigator.userAgent.slice(0, 500),
        event_source_url: location.href.split('#')[0].slice(0, 500)
      };
    },
    // stage: "contato" (passo 1 das etapas), "completo" (fim das etapas) ou "unico" (formulário normal)
    lead: function (stage, data, done) {
      data = data || {};
      var id = data.lead_id || ('lead-' + Date.now().toString(36));
      var finished = false;
      function finish() { if (!finished) { finished = true; if (done) done(); } }

      var ev = stage === 'contato' ? 'lead_contact' : 'lead_submitted';
      var push = { event: ev, lead_type: 'franquia', lead_id: id, lead_stage: stage, capital: data.capital || '', timeline: data.timeline || '' };
      if (done && loaded) { push.eventCallback = finish; push.eventTimeout = 1500; }
      window.dataLayer.push(push);

      if (loaded && window.fbq) {
        var props = { content_name: 'Franquia 4 Charge' };
        if (stage === 'completo') window.fbq('track', 'CompleteRegistration', props, { eventID: id + '-completo' });
        else window.fbq('track', 'Lead', props, { eventID: id + '-' + stage });
      }
      // sem aceite (GTM não carregado) segue na hora; com aceite, espera no máximo 1,5 s
      if (done) { if (loaded) setTimeout(finish, 1500); else finish(); }
    }
  };
})();
