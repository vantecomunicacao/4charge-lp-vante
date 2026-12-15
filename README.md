# LP Franquia 4 Charge

Landing page de captação de franqueados da 4 Charge. Site estático (HTML, CSS e JS puros, sem build).

## Páginas

- `index.html`: LP principal, com o formulário em 3 etapas que abre numa janela (vídeo, galeria, simulador, formulário; usa `css/etapas.css` e `js/etapas.js` além dos arquivos comuns)
- `formulario-normal.html`: mesma LP com o formulário completo numa única tela, mantida como alternativa (`noindex`)
- `api/lead.js`: função da Vercel que recebe os leads (banco Neon, webhook e API de Conversões da Meta)
- `api/lead-claim.js`: reserva o aviso de cada lead (uma linha e um e-mail por cadastro)
- `privacidade.html`: política de privacidade
- `obrigado.html`: página de obrigado, aberta após o envio de qualquer uma das versões (`noindex`)

As duas versões enviam para a mesma função, `api/lead.js`.

Na página principal (em etapas) a ordem é contato → capital → cidade e prazo, e o lead é enviado duas vezes com o mesmo `lead_id`: com `stage: "contato"` assim que nome, WhatsApp e e-mail são preenchidos, e com `stage: "completo"` no fim. Assim quem desiste no meio não se perde; o sistema deve atualizar o lead pelo `lead_id`.

## Estrutura

```
index.html
formulario-normal.html
obrigado.html
css/style.css
js/main.js
img/
```

## Publicar na Vercel

1. Na Vercel: **Add New > Project**, importe este repositório. Framework: **Other**. Não há comando de build.
2. Em **Settings > Environment Variables**, cadastre as variáveis abaixo (os nomes estão em `.env.example`). Marque o token como **Sensitive**.
3. Faça um novo deploy para as variáveis valerem.

| Variável | Obrigatória | Para quê |
|---|---|---|
| `DATABASE_URL` | para guardar os leads | Criada sozinha ao conectar o Neon (veja abaixo). |
| `LEADS_API_KEY` | para o aviso único | Chave que o n8n usa para chamar `/api/lead-claim`. Fica na Vercel e no nó HTTP do n8n. |
| `META_CAPI_TOKEN` | para a API de Conversões | Token da API de Conversões da Meta. Fica só na Vercel, nunca no código. |
| `LEAD_WEBHOOK_URL` | para registrar os leads | Endereço do sistema que recebe os leads (do Igor). Sem ela, o lead é recebido mas não é guardado em lugar nenhum. |
| `LEAD_WEBHOOK_SECRET` | não | Senha enviada no cabeçalho `Authorization: Bearer ...` para o webhook conferir que o lead veio da LP. |
| `ALLOWED_ORIGIN` | recomendada | Domínio(s) da LP, ex.: `https://lp.4charge.com.br`. Bloqueia envios de outros sites. |
| `META_TEST_EVENT_CODE` | não | Código de teste do Gerenciador de Eventos. Use para validar e depois apague. |
| `META_PIXEL_ID`, `META_API_VERSION` | não | Já vêm com o Pixel da 4 Charge e a versão `v23.0`. |

### Como o lead circula

1. O formulário envia o lead para `POST /api/lead` (função em `api/lead.js`). No localhost não há função, então o envio é só simulado.
2. A função valida os dados, grava no Neon e repassa para `LEAD_WEBHOOK_URL`, ao mesmo tempo. O lead vale se pelo menos um dos dois funcionar; se os dois falharem, o formulário mostra erro e a pessoa tenta de novo.
3. Se a pessoa aceitou os cookies e `META_CAPI_TOKEN` existe, a função envia o mesmo evento do Pixel para a API de Conversões (`Lead` no contato, `CompleteRegistration` no fim), com e-mail, telefone, nome e cidade criptografados (SHA-256), IP, navegador e os cookies `_fbp`/`_fbc`. O `event_id` é igual ao do Pixel, então a Meta não conta o lead duas vezes. Se a Meta falhar, o lead continua valendo.

### Banco de leads (Neon)

Cópia de segurança de todos os leads, além do webhook.

1. Na Vercel, abra o projeto e vá em **Storage > Create Database > Neon** (pelo Marketplace). Escolha a região de São Paulo se aparecer.
2. Conecte o banco ao projeto. A Vercel cria a variável `DATABASE_URL` sozinha.
3. Faça um novo deploy. A tabela `leads` é criada sozinha no primeiro lead (o SQL também está em `db/schema.sql`).

Cada pessoa vira uma linha só: o passo "contato" cria a linha e o "completo" completa a mesma linha (mesmo `lead_id`). Quem só deixou o contato fica com `stage = 'contato'`.

- **Ver e exportar:** no painel do Neon, **SQL Editor**, rode uma das consultas de `db/schema.sql` e exporte em CSV.
- **LGPD:** se alguém pedir para apagar os dados, rode `delete from leads where email = '...'`. Dê acesso ao Neon só a quem precisa.

### O que o webhook recebe

Um POST em JSON por etapa, com o mesmo `lead_id` (o n8n deve atualizar o lead pelo `lead_id`, não criar outro):

- **Cadastro:** `lead_id`, `stage` (`contato`, `completo` ou `unico`), `name`, `email`, `phone`, `city`, `capital`, `timeline`, `sales_xp`, `consent`, `form_version` (`etapas` ou `formulario-normal`).
- **Origem em campos próprios:** `utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`, `utm_id`, `gclid`, `fbclid`, `gbraid`, `wbraid`, `msclkid`. Vêm da página do cadastro se ela tiver UTMs; senão, da primeira visita. O campo `utm_origin` diz de onde vieram.
- **Origem completa:** `first_touch` (primeira visita, guardada por 30 dias, com `landing_url`, `landing_referrer` e `first_visit_at`) e `last_touch` (parâmetros da página no cadastro), `page_url`, `page_path`, `referrer`.
- **Meta e aparelho:** `event_id`, `ads_consent`, `fbp`, `fbc`, `user_agent`, `ip`.
- **Localização aproximada (pela Vercel):** `geo.city`, `geo.region`, `geo.country`.
- **Datas:** `sent_at` (navegador) e `received_at` (servidor). Campo fixo `source: "lp-4charge-franquia"`.
- **Respostas extras (v2-2026):** `answers` (objeto) e cada resposta também em campo próprio: `estado`, `cidade`, `momento`, `empresario`, `conheceu`. Na v2 a etapa 1 (`/v2-2026/`) manda o `contato` e a etapa 2 (`/v2-2026/etapa-2.html`) manda o `completo`, com `form_version: "v2-2026"`. No banco ficam na coluna `answers` (jsonb).

### Aviso único (planilha do Igor + e-mail)

`POST /api/lead-claim` com `{ "lead_id": "..." }` e o cabeçalho `x-api-key: LEADS_API_KEY`. Só a primeira chamada de cada lead recebe `claimed: true` e os dados mais completos do banco; as seguintes recebem `claimed: false`. O n8n espera um pouco depois de cada envio (contato e completo) e chama esta rota, então a planilha do Igor ganha uma única linha e o Igor recebe um único e-mail, com tudo o que a pessoa preencheu até ali.

## Antes de publicar

- **Rastreio (`js/tracking.js`):** GTM `GTM-PSJ8HLD` (GA4 e Google Ads) e Meta Pixel `5743961442300205`, carregados só depois do aceite no banner de cookies (Consent Mode v2). No dataLayer: `lead_contact` e `lead_submitted`; na Meta: `Lead` e `CompleteRegistration`. No GTM, as conversões do Google Ads precisam de um acionador para `lead_submitted` que aceite o domínio da LP.
- **Vídeos:** tocam do Bunny Stream da 4 Charge (biblioteca `792890`).

## Rodar localmente

```bash
python -m http.server 8123
```

Depois abrir http://localhost:8123/
