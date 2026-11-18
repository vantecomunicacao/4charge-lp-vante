# LP Franquia 4 Charge

Landing page de captação de franqueados da 4 Charge. Site estático (HTML, CSS e JS puros, sem build).

## Páginas

- `index.html`: LP da franquia (vídeo, simulador, formulário)
- `obrigado.html`: página de obrigado, aberta após o envio do formulário (`noindex`)

## Estrutura

```
index.html
obrigado.html
css/style.css
js/main.js
img/
```

## Antes de publicar

- **Destino dos leads:** preencher `FORM_ENDPOINT` no início de `js/main.js` com a URL que recebe os leads (webhook do CRM, n8n etc.). Vazio, o formulário valida e redireciona para o obrigado, mas não envia nada.
- **Formato do envio:** `POST` em JSON com `name`, `email`, `phone`, `city`, `capital`, `timeline`, `sales_xp`, `consent`, `attribution` (UTMs e IDs de clique da primeira visita, guardados por 30 dias), `referrer`, `page_path` e `sent_at`.
- **Tracking:** não há GTM, Pixel nem banner de cookies. Se forem adicionados, incluir também o consentimento.
- **Vídeos:** tocam do Bunny Stream da 4 Charge (biblioteca `792890`).

## Rodar localmente

```bash
python -m http.server 8123
```

Depois abrir http://localhost:8123/
