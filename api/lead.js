// Função da Vercel que recebe os leads da LP (POST /api/lead).
//
// 1. Guarda o lead no banco Neon (DATABASE_URL), como cópia de segurança.
// 2. Repassa o lead para o sistema da 4 Charge (LEAD_WEBHOOK_URL), se estiver configurado.
// 3. Envia o evento para a API de Conversões da Meta (META_CAPI_TOKEN), só de quem aceitou os cookies.
//
// Os segredos ficam nas variáveis de ambiente da Vercel, nunca no código ou no GitHub.
// Veja o README para a lista de variáveis.

const crypto = require('crypto');
const { neon } = require('@neondatabase/serverless');

// A integração do Neon na Vercel cria DATABASE_URL sozinha
const DB_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL;

const PIXEL_ID = process.env.META_PIXEL_ID || '5743961442300205';
const API_VERSION = process.env.META_API_VERSION || 'v23.0';
const MAX_BODY = 20000;

// Evento da Meta para cada etapa (iguais aos do Pixel em js/tracking.js)
const META_EVENT = { contato: 'Lead', unico: 'Lead', completo: 'CompleteRegistration' };

function sha256(value) {
  if (!value) return undefined;
  return crypto.createHash('sha256').update(String(value).trim().toLowerCase()).digest('hex');
}
function clean(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max || 300) : '';
}
function digits(value) {
  return String(value || '').replace(/\D/g, '');
}

// Respostas extras (ex.: etapa 2 da v2-2026): objeto chave -> texto, limitado em quantidade e tamanho
const MAX_ANSWERS = 20;
function cleanAnswers(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const out = {};
  let n = 0;
  Object.keys(value).forEach(function (k) {
    if (n >= MAX_ANSWERS || !/^[a-z0-9_]{1,40}$/.test(k)) return;
    const v = typeof value[k] === 'number' || typeof value[k] === 'boolean' ? String(value[k]) : clean(value[k], 300);
    if (!v) return;
    out[k] = v;
    n++;
  });
  return n ? out : null;
}

function readBody(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  return new Promise(function (resolve, reject) {
    let data = '';
    req.on('data', function (chunk) {
      data += chunk;
      if (data.length > MAX_BODY) reject(new Error('corpo grande demais'));
    });
    req.on('end', function () {
      try { resolve(JSON.parse(data || '{}')); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

function validate(b) {
  if (!b || typeof b !== 'object') return 'Dados inválidos.';
  if (!META_EVENT[b.stage]) return 'Etapa inválida.';
  if (!clean(b.name, 200)) return 'Informe o nome.';
  if (digits(b.phone).length < 10) return 'Informe o WhatsApp com DDD.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean(b.email, 200))) return 'Confira o e-mail.';
  if (b.consent !== true) return 'É preciso aceitar o contato.';
  return '';
}

// Monta o lead que vai para o sistema da 4 Charge (sem os dados técnicos da Meta)
function leadForWebhook(b) {
  const answers = cleanAnswers(b.answers);
  const a = answers || {};
  return {
    lead_id: clean(b.lead_id, 80),
    stage: b.stage,
    name: clean(b.name, 200),
    email: clean(b.email, 200),
    phone: clean(b.phone, 30),
    // respostas que já têm campo próprio também preenchem esse campo (cidade -> city, prazo -> timeline...)
    city: clean(b.city, 120) || clean(a.cidade, 120),
    capital: clean(b.capital, 120),
    timeline: clean(b.timeline, 120) || clean(a.momento || a.prazo, 120),
    sales_xp: clean(b.sales_xp, 120) || clean(a.experiencia_vendas, 120),
    answers: answers,
    consent: true,
    attribution: b.attribution && typeof b.attribution === 'object' ? b.attribution : null,
    referrer: clean(b.referrer, 500) || null,
    page_path: clean(b.page_path, 300),
    sent_at: clean(b.sent_at, 40),
    received_at: new Date().toISOString()
  };
}

/* Banco Neon: uma linha por lead. O passo "contato" cria a linha e o "completo" completa a mesma linha
   (mesmo lead_id). A tabela é criada sozinha na primeira vez; o SQL também está em db/schema.sql. */
let tableReady = null;
function ensureTable(sql) {
  if (!tableReady) {
    tableReady = (async function () {
      await sql.query(
        'create table if not exists leads (' +
        '  id bigserial primary key,' +
        '  lead_id text not null unique,' +
        '  stage text not null,' +
        '  name text, email text, phone text, city text,' +
        '  capital text, timeline text, sales_xp text,' +
        '  attribution jsonb, referrer text, page_path text,' +
        '  ads_consent boolean not null default false,' +
        '  lead_sent_at timestamptz,' +
        '  created_at timestamptz not null default now(),' +
        '  updated_at timestamptz not null default now()' +
        ')'
      );
      await sql.query('create index if not exists leads_created_at_idx on leads (created_at desc)');
      // quando o aviso (planilha do Igor + e-mail) já foi feito para este lead; usado por api/lead-claim.js
      await sql.query('alter table leads add column if not exists notified_at timestamptz');
      // respostas extras de formulários com mais perguntas (ex.: etapa 2 da v2-2026)
      await sql.query('alter table leads add column if not exists answers jsonb');
    })().catch(function (e) { tableReady = null; throw e; });
  }
  return tableReady;
}

async function saveLead(lead, adsConsent) {
  const sql = neon(DB_URL);
  await ensureTable(sql);
  const sentAt = Date.parse(lead.sent_at) ? new Date(lead.sent_at).toISOString() : null;
  await sql.query(
    'insert into leads (lead_id, stage, name, email, phone, city, capital, timeline, sales_xp, attribution, referrer, page_path, ads_consent, lead_sent_at, answers) ' +
    'values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) ' +
    'on conflict (lead_id) do update set ' +
    "  stage = case when leads.stage = 'completo' then leads.stage else excluded.stage end, " +
    "  name = coalesce(nullif(excluded.name, ''), leads.name), " +
    "  email = coalesce(nullif(excluded.email, ''), leads.email), " +
    "  phone = coalesce(nullif(excluded.phone, ''), leads.phone), " +
    "  city = coalesce(nullif(excluded.city, ''), leads.city), " +
    "  capital = coalesce(nullif(excluded.capital, ''), leads.capital), " +
    "  timeline = coalesce(nullif(excluded.timeline, ''), leads.timeline), " +
    "  sales_xp = coalesce(nullif(excluded.sales_xp, ''), leads.sales_xp), " +
    '  attribution = coalesce(leads.attribution, excluded.attribution), ' +
    // junta as respostas novas com as anteriores (as novas valem quando a chave se repete)
    "  answers = case when excluded.answers is null then leads.answers else coalesce(leads.answers, '{}'::jsonb) || excluded.answers end, " +
    '  ads_consent = excluded.ads_consent, ' +
    '  updated_at = now()',
    [lead.lead_id, lead.stage, lead.name, lead.email, lead.phone, lead.city, lead.capital, lead.timeline, lead.sales_xp,
      lead.attribution ? JSON.stringify(lead.attribution) : null, lead.referrer, lead.page_path, adsConsent, sentAt,
      lead.answers ? JSON.stringify(lead.answers) : null]
  );
}

// Tudo o que vai para o webhook: o lead, as UTMs e IDs de clique "abertos" em campos próprios,
// a primeira e a última origem, os dados da Meta, o aparelho e a localização aproximada (da Vercel).
const TRACK_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id', 'gclid', 'fbclid', 'gbraid', 'wbraid', 'msclkid'];

function webhookPayload(b, lead, req) {
  const first = lead.attribution || {};
  const last = {};
  try {
    new URL(clean(b.event_source_url, 500)).searchParams.forEach(function (v, k) { last[k] = v.slice(0, 500); });
  } catch (e) { /* sem URL */ }
  // Campos abertos: da página do cadastro, se ela veio de anúncio; senão, da primeira visita (sem misturar as duas)
  const pick = TRACK_KEYS.some(function (k) { return last[k]; }) ? last : first;
  const flat = {};
  TRACK_KEYS.forEach(function (k) { flat[k] = pick[k] || ''; });
  const header = function (name) { try { return decodeURIComponent(req.headers[name] || ''); } catch (e) { return ''; } };

  const base = Object.assign({}, lead);
  delete base.attribution;                     // vai como first_touch
  const pagePath = lead.page_path || '';
  const payload = Object.assign({ source: 'lp-4charge-franquia' }, base, flat, {
    utm_origin: pick === last ? 'pagina_do_cadastro' : (Object.keys(first).length ? 'primeira_visita' : 'sem_utm'),
    first_touch: lead.attribution,             // origem da primeira visita (guardada por 30 dias)
    last_touch: Object.keys(last).length ? last : null,  // parâmetros da página no momento do cadastro
    page_url: clean(b.event_source_url, 500) || null,
    form_version: pagePath.indexOf('v2-2026') !== -1 ? 'v2-2026' : (pagePath.indexOf('formulario-normal') !== -1 ? 'formulario-normal' : 'etapas'),
    event_id: clean(b.event_id, 120),
    ads_consent: b.ads_consent === true,
    fbp: clean(b.fbp, 200) || null,
    fbc: clean(b.fbc, 500) || null,
    user_agent: clean(b.user_agent, 500) || req.headers['user-agent'] || null,
    ip: String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || null,
    geo: { city: header('x-vercel-ip-city'), region: header('x-vercel-ip-country-region'), country: header('x-vercel-ip-country') }
  });
  // cada resposta extra também vai "aberta", em campo próprio (sem sobrescrever os campos do lead)
  if (lead.answers) {
    Object.keys(lead.answers).forEach(function (k) {
      if (!(k in payload)) payload[k] = lead.answers[k];
    });
  }
  return payload;
}

async function sendWebhook(lead) {
  const res = await fetch(process.env.LEAD_WEBHOOK_URL, {
    method: 'POST',
    headers: Object.assign(
      { 'Content-Type': 'application/json' },
      process.env.LEAD_WEBHOOK_SECRET ? { Authorization: 'Bearer ' + process.env.LEAD_WEBHOOK_SECRET } : {}
    ),
    body: JSON.stringify(lead)
  });
  if (!res.ok) throw new Error('webhook respondeu ' + res.status);
}

async function sendMeta(b, req) {
  const name = clean(b.name, 200).split(/\s+/);
  const city = clean(b.city, 120).split('/');
  let phone = digits(b.phone);
  if (phone.length <= 11) phone = '55' + phone;  // a Meta pede o número com o código do país

  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const userData = {
    em: [sha256(b.email)],
    ph: [sha256(phone)],
    fn: [sha256(name[0])],
    ln: name.length > 1 ? [sha256(name[name.length - 1])] : undefined,
    ct: city[0] ? [sha256(city[0].replace(/\s+/g, ''))] : undefined,
    st: city[1] ? [sha256(city[1].replace(/\s+/g, ''))] : undefined,
    country: [sha256('br')],
    external_id: [sha256(b.lead_id)],
    client_ip_address: forwarded || undefined,
    client_user_agent: clean(b.user_agent, 500) || req.headers['user-agent'],
    fbp: clean(b.fbp, 200) || undefined,
    fbc: clean(b.fbc, 500) || undefined
  };

  const event = {
    event_name: META_EVENT[b.stage],
    event_time: Math.floor(Date.now() / 1000),
    event_id: clean(b.event_id, 120),
    action_source: 'website',
    event_source_url: clean(b.event_source_url, 500) || undefined,
    user_data: userData,
    custom_data: { content_name: 'Franquia 4 Charge', lead_stage: b.stage, capital: clean(b.capital, 120) || undefined }
  };

  const body = { data: [event] };
  if (process.env.META_TEST_EVENT_CODE) body.test_event_code = process.env.META_TEST_EVENT_CODE;

  const url = 'https://graph.facebook.com/' + API_VERSION + '/' + PIXEL_ID + '/events?access_token=' +
    encodeURIComponent(process.env.META_CAPI_TOKEN);
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error('Meta respondeu ' + res.status + ': ' + (await res.text()).slice(0, 300));
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Use POST.' });
  }

  // Aceita só envios vindos do próprio site (se ALLOWED_ORIGIN estiver definido)
  const allowed = process.env.ALLOWED_ORIGIN;
  if (allowed && req.headers.origin && allowed.split(',').map(function (s) { return s.trim(); }).indexOf(req.headers.origin) === -1) {
    return res.status(403).json({ ok: false, error: 'Origem não permitida.' });
  }

  let body;
  try { body = await readBody(req); } catch (e) { return res.status(400).json({ ok: false, error: 'Dados inválidos.' }); }

  const problem = validate(body);
  if (problem) return res.status(400).json({ ok: false, error: problem });

  const lead = leadForWebhook(body);

  // Guarda no banco e repassa ao sistema ao mesmo tempo. O lead vale se pelo menos um dos dois funcionou;
  // se os dois estão configurados e os dois falharam, o formulário mostra erro e a pessoa tenta de novo.
  const jobs = [];
  if (DB_URL) jobs.push(['banco', saveLead(lead, body.ads_consent === true)]);
  if (process.env.LEAD_WEBHOOK_URL) jobs.push(['webhook', sendWebhook(webhookPayload(body, lead, req))]);

  if (!jobs.length) {
    console.warn('[lead] sem DATABASE_URL e sem LEAD_WEBHOOK_URL; lead recebido mas não guardado:', lead.lead_id, lead.stage);
  } else {
    const results = await Promise.allSettled(jobs.map(function (j) { return j[1]; }));
    results.forEach(function (r, i) {
      if (r.status === 'rejected') console.error('[lead] ' + jobs[i][0] + ' falhou:', r.reason && r.reason.message);
    });
    if (!results.some(function (r) { return r.status === 'fulfilled'; })) {
      return res.status(502).json({ ok: false, error: 'Não foi possível registrar o cadastro. Tente novamente.' });
    }
  }

  // A Meta é só medição: se falhar, o lead continua valendo
  if (process.env.META_CAPI_TOKEN && body.ads_consent === true) {
    try { await sendMeta(body, req); } catch (e) { console.error('[lead] Meta CAPI falhou:', e.message); }
  }

  return res.status(200).json({ ok: true, lead_id: lead.lead_id });
};
