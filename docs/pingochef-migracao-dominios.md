# Migração de domínios do PingoChef

## Estado observado em 22/12/2026

| Verificação | Resultado |
| --- | --- |
| Vercel WEB | `pingochef.com` verificado. `www.pingochef.com` já responde com 308 preservando o caminho e a consulta. |
| Vercel API | `api.pingochef.com` verificado. `/api/v1/health` responde 200. |
| Proxy WEB em produção | `pingochef.com/api/v1/health` responde 404 `DEPLOYMENT_NOT_FOUND`. O rewrite publicado aponta para `pingochef-api.vercel.app`, que também respondeu 404. |
| Origem da API | O preflight de login aceitou o WEB legado e recusou o domínio oficial. |
| Aliases antigos | WEB e API antigos retornaram 404. Restaurar o WEB legado é condição para recuperar os QR Codes impressos. |
| Supabase | O projeto ativo não tem Edge Functions nem agendamentos via pg_cron. A busca agregada por hosts legados em empresas, design, snapshots, configurações de QR e funções públicas retornou zero ocorrências. Site URL, Redirect URLs e templates do Auth precisam de conferência no painel. |
| Mux | A lista consultada contém apenas o domínio WEB legado como referrer. Agentes de alto risco e requisições sem user-agent estão bloqueados. |

Não há intervenção de DNS indicada pela Vercel nos domínios oficiais. Se for necessário alterar um registro, consulte primeiro os valores exibidos na página **Settings → Domains** do projeto correto.

## Configuração por projeto e ambiente

**WEB** (`pingochef-web`). O Angular continua com `API_BASE_URL=/api/v1`. O `frontend/vercel.json` reescreve `/api/*` para `https://api.pingochef.com/api/*`, antes do fallback da SPA. Nenhuma variável nova ou segredo no frontend. O proxy local continua em `localhost:3000`. Para homologação com dados reais, use um deploy protegido do WEB com o rewrite apontado para a API de homologação e configure uma origem estável nesse ambiente. O projeto API inspecionado possui as variáveis de migração apenas para produção. Não autorize hosts de preview por wildcard e não teste mutações de preview na API de produção.

**API** (`pingochef-api`). No ambiente Production, preparar os valores abaixo. Preserve entradas exatas adicionais que já sejam necessárias para origens legítimas.

| Variável | Valor ou regra durante a transição |
| --- | --- |
| `FRONTEND_ORIGINS` | Incluir `https://pingochef.com,https://pingochef-web-drab.vercel.app`. |
| `ADMIN_ORIGINS` | Preservar a origem administrativa atual. Incluir `https://pingochef.com` se o admin também for acessado em `/admin` pelo WEB oficial. |
| `PUBLIC_MENU_ORIGIN` | `https://pingochef.com`. QR Codes novos usam a origem oficial. |
| `OWNER_RECOVERY_CALLBACK_URL` | `https://pingochef.com/api/v1/auth/recover`. A variável antiga `OWNER_AUTH_CALLBACK_URL` é fallback e pode ser mantida durante a transição. |
| `VIDEO_UPLOAD_ALLOWED_ORIGINS` | Incluir `https://pingochef.com` e manter as origens existentes de upload durante a transição. |

Preserve as credenciais, o projeto Supabase, o ID da restrição Mux, as chaves das sessões, os segredos de webhook e cron e as configurações de cookies. A recuperação responde com uma rota relativa para manter a página de nova senha na origem que recebeu o cookie. Os navegadores tratam cada origem separadamente. Na origem nova, o usuário volta a autenticar e escolhe novamente as preferências de privacidade. O histórico no servidor e o conteúdo publicado continuam associados ao mesmo estabelecimento.

## Ativação após autorização

1. Guarde os IDs dos deploys atuais, as variáveis por ambiente, o estado dos aliases e os valores atuais do Supabase e do Mux. Na Vercel, restaure a associação de `pingochef-web-drab.vercel.app` ao WEB e de `pingochef-api.vercel.app` à API. Confira se os aliases pertencem aos projetos corretos antes de associá-los. Se a Vercel não permitir reassociar um alias antigo, abra um chamado com a Vercel. Um redirect no novo domínio não recebe tráfego dirigido a um alias que retorna 404.
2. No Supabase Auth, configure **Site URL** como `https://pingochef.com`. Adicione o callback oficial exato da tabela a **Redirect URLs**, preservando os callbacks legados válidos durante a transição. Em **Email Templates**, confira que o link de recuperação usa o destino solicitado pelo backend e envia `token_hash`, como em `{{ .RedirectTo }}?token_hash={{ .TokenHash }}`. Se o template já respeitar esse contrato, preserve-o. Teste um e-mail antigo ainda válido e um novo após ativar. [Configuração de Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
3. No Mux, acrescente `pingochef.com` à lista de referrers da restrição usada em produção e preserve os hosts existentes. Mantenha as regras de referrer ausente e user-agent e o ID usado pelos tokens. Confira a entrega de `/api/v1/webhooks/mux` em `https://api.pingochef.com`. Se o destino do webhook mudar, valide o signing secret do endpoint resultante antes de desativar o anterior. [Restrições de reprodução do Mux](https://www.mux.com/docs/guides/secure-video-playback)
4. Aplique as variáveis no projeto API, publique a API e valide o health direto e o preflight com a origem oficial. Publique o WEB com o rewrite atualizado e valide o mesmo health pela origem WEB. Compare o JSON e a ausência de redirecionamento no proxy. Mantenha os crons no projeto API. Confira status e logs de execução pelos jobs existentes em vez de disparar a remoção de contas manualmente.
5. Valide com contas de teste. No proprietário, confira cadastro com convite, login novo, renovação de sessão, recuperação, edição, prévia, publicação, transferências e upload. No admin, confira login e consulta autenticada no host autorizado. No cardápio, valide QR novo, QR antigo e `/m`, `/c` e `/q` com os parâmetros originais, foto, vídeo, curtida, carrinho e pedido. Confira Analytics com consentimento concedido e negado, preserve a origem do QR e confirme que dados de outro estabelecimento não aparecem. Inspecione CSP, cookies host-only Secure e HttpOnly, CSRF e CORS usando as origens esperadas.
6. Com o alias WEB legado restaurado e os testes concluídos, adicione a propriedade abaixo ao `frontend/vercel.json`. Use 307 para a primeira validação, teste parâmetros e só então troque para 308. A lista é limitada às rotas WEB conhecidas. Os caminhos API, callbacks de recuperação, workers e assets continuam atendidos pelo endereço original. [Redirecionamentos por configuração da Vercel](https://vercel.com/docs/routing/redirects/configuration-redirects)

```json
{
  "redirects": [
    {
      "source": "/",
      "has": [{ "type": "host", "value": "pingochef-web-drab\\.vercel\\.app" }],
      "destination": "https://pingochef.com/",
      "statusCode": 307
    },
    {
      "source": "/:page(inicio|formulario|plans|ajuda|terms|privacy|m|c|q)/:path*",
      "has": [{ "type": "host", "value": "pingochef-web-drab\\.vercel\\.app" }],
      "destination": "https://pingochef.com/:page/:path*",
      "statusCode": 307
    }
  ]
}
```

Use um QR antigo real para confirmar que o slug, identificador e query chegam intactos. As rotas Angular `/c` e `/q` preservam os parâmetros ao abrir o cardápio. Verifique `robots.txt`, sitemap e os cabeçalhos `X-Robots-Tag` dos painéis e previews. Os metadados por rota são definidos pelo Angular após a navegação. O sitemap lista páginas institucionais e não inclui cardápios ou rascunhos.

## Rollback

Remova primeiro os redirects legados ou volte a 307. Um 308 pode continuar em cache, então mantenha o domínio oficial servindo as rotas antigas durante a reversão. Restaure as variáveis de origem e o callback anteriores apenas se o host anterior estiver respondendo. Se precisar reverter o WEB para um deploy que aponte ao alias legado da API, restaure e teste esse alias **antes**. Alternativamente, republique o código anterior com o rewrite para a API oficial. Restaure a configuração anterior do Auth e do Mux se necessário, preservando ambas as origens até validar os links e sessões em uso.

Não há migration de dados neste corte. Slugs e identificadores de QR são preservados. Links externos cadastrados por estabelecimentos ficam intactos.

## Arquivos deste corte

- WEB e SEO em `frontend/vercel.json`, `frontend/src/app/{app,institutional-metadata}.ts`, `frontend/src/app/constants/{site,public-menu}.ts`, `frontend/src/app/admin/admin-invites.component.ts` e `frontend/public/{robots.txt,sitemap.xml}`.
- Rotas legadas em `frontend/src/app/app.routes.ts` e `frontend/src/app/pages/public-menu/qr-entry.component.ts`.
- API em `backend/.env.example` e `backend/src/controllers/owner-auth.controller.ts`.
- Validação em `frontend/e2e/dashboard-home.spec.ts` e nas suítes de autenticação, pedidos e links comerciais do backend.

## Validação local

- Builds WEB e API concluídos. A varredura de segredos aprovou o bundle WEB. O Chromium confirmou o link oficial no painel, canonical e Open Graph da rota institucional e preservação de parâmetros e fragmentos nas rotas simuladas `/c` e `/q`.
- Backend com 10 suítes aprovadas na rodada ampla. As suítes de autenticação, pedidos e links comerciais passaram na reexecução direcionada, com 83 testes.
- Playwright com 10 cenários aprovados e 6 falhas. Quatro casos aguardavam um indicador de vídeo ausente no painel, um atingiu o limite de tempo após conferir o link oficial e um falhou ao reabrir o checkout do WhatsApp. O corte não altera cotas, exibição de vídeos no painel ou lógica do carrinho. A lista de validação em ambiente implantado permanece na etapa 5.
