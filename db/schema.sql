-- Tabela de leads da LP da franquia 4 Charge (Neon / Postgres).
-- A função api/lead.js cria esta tabela sozinha no primeiro lead.
-- Este arquivo serve de referência ou para criar a tabela manualmente no SQL Editor do Neon.

create table if not exists leads (
  id bigserial primary key,
  lead_id text not null unique,          -- o mesmo código usado no Pixel e na API de Conversões
  stage text not null,                   -- contato | completo | unico
  name text, email text, phone text, city text,
  capital text, timeline text, sales_xp text,
  attribution jsonb,                     -- utm_*, gclid, fbclid... da primeira visita
  referrer text, page_path text,
  ads_consent boolean not null default false,
  lead_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists leads_created_at_idx on leads (created_at desc);

-- Colunas acrescentadas depois (a função também as cria sozinha)
alter table leads add column if not exists notified_at timestamptz;   -- aviso único já feito (api/lead-claim.js)
alter table leads add column if not exists answers jsonb;             -- respostas extras, ex.: etapa 2 da v2-2026
                                                                     -- {"estado","cidade","momento","empresario","conheceu"}

-- Consultas úteis ---------------------------------------------------------

-- Últimos leads
-- select created_at, stage, name, phone, email, city, capital, timeline from leads order by created_at desc limit 100;

-- Quem deixou o contato mas não terminou o cadastro
-- select created_at, name, phone, email from leads where stage = 'contato' order by created_at desc;

-- Respostas da etapa 2 da v2-2026
-- select created_at, name, answers->>'estado' as estado, answers->>'cidade' as cidade, answers->>'empresario' as empresario, answers->>'conheceu' as conheceu from leads where answers is not null order by created_at desc;

-- Leads por origem (UTM)
-- select attribution->>'utm_source' as origem, count(*) from leads group by 1 order by 2 desc;

-- LGPD: apagar os dados de uma pessoa a pedido dela
-- delete from leads where email = 'email@da.pessoa';
