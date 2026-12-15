// Reserva o aviso de um lead (POST /api/lead-claim), usado pelo n8n no caminho da planilha do Igor.
//
// Cada cadastro pode gerar dois envios (contato e completo). O n8n espera um pouco e chama esta rota;
// só a primeira chamada de cada lead recebe "claimed: true" e os dados mais completos do banco,
// então a planilha do Igor ganha uma única linha e o Igor recebe um único e-mail.
//
// Protegida pela chave LEADS_API_KEY (cabeçalho x-api-key), cadastrada na Vercel e no n8n.

const crypto = require('crypto');
const { neon } = require('@neondatabase/serverless');

const DB_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL;

function sameKey(a, b) {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
}

function readBody(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  return new Promise(function (resolve, reject) {
    let data = '';
    req.on('data', function (chunk) { data += chunk; if (data.length > 5000) reject(new Error('grande demais')); });
    req.on('end', function () { try { resolve(JSON.parse(data || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

let columnReady = null;

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Use POST.' });
  }
  if (!process.env.LEADS_API_KEY || !sameKey(req.headers['x-api-key'], process.env.LEADS_API_KEY)) {
    return res.status(401).json({ ok: false, error: 'Chave inválida.' });
  }
  if (!DB_URL) return res.status(500).json({ ok: false, error: 'Banco não configurado.' });

  let body;
  try { body = await readBody(req); } catch (e) { return res.status(400).json({ ok: false, error: 'Dados inválidos.' }); }
  const leadId = typeof body.lead_id === 'string' ? body.lead_id.trim().slice(0, 80) : '';
  if (!leadId) return res.status(400).json({ ok: false, error: 'Informe o lead_id.' });

  try {
    const sql = neon(DB_URL);
    if (!columnReady) {
      columnReady = sql.query('alter table leads add column if not exists notified_at timestamptz')
        .then(function () { return sql.query('alter table leads add column if not exists answers jsonb'); })
        .catch(function (e) { columnReady = null; throw e; });
    }
    await columnReady;

    // Reserva de forma atômica: só uma chamada consegue marcar notified_at
    const rows = await sql.query(
      'update leads set notified_at = now() where lead_id = $1 and notified_at is null ' +
      'returning lead_id, stage, name, email, phone, city, capital, timeline, sales_xp, answers, attribution, page_path, created_at, updated_at',
      [leadId]
    );
    if (rows.length) return res.status(200).json({ ok: true, claimed: true, lead: rows[0] });

    const found = await sql.query('select stage, notified_at from leads where lead_id = $1', [leadId]);
    return res.status(200).json({
      ok: true,
      claimed: false,
      reason: found.length ? 'ja_avisado' : 'nao_encontrado'
    });
  } catch (e) {
    console.error('[lead-claim] falhou:', e.message);
    return res.status(500).json({ ok: false, error: 'Falha no banco.' });
  }
};
