# Planos e publicação

| Plano | Preço mensal apresentado | Templates publicados |
|---|---:|---|
| Free | Gratuito | Todos os estilos, com Vitrine Viva, Vidro Líquido ou sem tema |
| Basic | R$ 34,90 | Todos |
| Medium | R$ 49,90 | Todos |
| Pro | R$ 69,90 | Todos |

Os limites de produtos, categorias, analytics e QR permanecem iguais. Os preços apresentados vêm do catálogo da API em `owner-commercial.controller.ts`. A contratação online continua indisponível; os planos pagos oferecem contato com o atendimento, sem criar checkout ou assinatura fictícia.

A migração `20261104020000_update_plan_permissions.sql` configura as permissões de templates. Durante o MVP, vídeos de produto ficam fora da oferta de todos os planos. A API não oferece envio ou reprodução, e os arquivos existentes e permissões internas permanecem disponíveis para manutenção. A alteração do catálogo comercial utiliza os valores da API.

O Free pode selecionar, personalizar, salvar, importar e pré-visualizar qualquer tema. A migração `20261211000000_free_menu_theme_allowlist.sql` valida o tema do cardápio na RPC de publicação, sob o bloqueio de capacidade existente. Rascunhos e importações só chegam ao cardápio público após publicação. Se um tema pago já publicado perder a permissão, a API pública usa o estilo selecionado sem esse tema, preservando as cores, fontes, imagens e conteúdo do cliente. A marca PingoChef aparece no Free e fica oculta nos planos pagos.

A página de planos usa quatro identidades neon e ícones vetoriais com volume, sem bibliotecas ou canvas. Selecionar um card ou usar “Explorar os recursos” destaca o plano e abre detalhes, com foco no título e retorno ao botão ao fechar. O Medium apresenta uma ilustração flutuante de QR; o Pro destaca Analytics e exportação CSV. Explorar não inicia cadastro nem contratação. Em telas sem hover as partículas e a ilustração são estáticas; movimento reduzido desativa as animações.

Verificação: `npm run test:database` no backend (PostgreSQL temporário, cadeia completa), testes de API e projeção pública, teste unitário de publicação, builds e Playwright `plan-permissions.spec.ts` e a comparação de planos em `owner-phase2.spec.ts`.
