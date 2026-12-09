# Guias de ajuda

- Criar o catálogo tipado em `frontend/src/app/pages/help/help-content.ts`, por seção do painel, com instruções curtas e identificadores estáveis.
- Montar o índice, a busca sem acentos e os artigos em `help.component.{ts,html,css}`. Usar links próprios para artigos, incluir navegação no celular e tratar endereços desconhecidos.
- Registrar `/ajuda` e `/ajuda/:artigo` em `app.routes.ts` e substituir o aviso “Em breve” de Guias rápidos pelo link na Central de ajuda.
- Conferir o build Angular e validar os vínculos e identificadores do catálogo.
