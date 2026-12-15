# PingoChef PWA

O proprietário instala o painel Angular existente pela sidebar. O manifesto abre `/dashboard` em modo standalone e inclui as rotas de autenticação no seu escopo. O guard e a sessão BFF funcionam como na web. Se o sistema não compartilhar os cookies do navegador com o app, faça login no app.

## Instalar e testar

- Android, no Chrome, entre no painel, abra a sidebar e toque em **Instalar PingoChef**. Confirme no diálogo do navegador.
- iOS, no Safari, abra a sidebar e toque em **Instalar PingoChef**. No menu **Compartilhar**, selecione **Adicionar à Tela de Início**. Se disponível, marque **Abrir como App** e confirme. O sistema decide a aparência da tela de início. O painel reutiliza seu loader e respeita a área segura padrão do navegador, com a altura móvel já baseada em `dvh`.
- Abra pelo ícone. Confira login, temas, menu lateral, edição, teclado, upload e recorte, prévia e publicação. Para conferir conectividade, interrompa a rede com o painel aberto. A aplicação continua online e usa a reconexão existente para restaurar a sessão.
- Para o teste automatizado de produção, rode `npm run build` dentro de `frontend`, defina `PWA_E2E=1` e execute `npx playwright test e2e/pwa.spec.ts --project chromium-mobile`. O teste serve o build em loopback e simula a API e os sinais de instalação. Execute também em Android e iOS físicos para conferir o prompt do sistema, a abertura pelo ícone, o teclado e as áreas seguras.

## Cache e segurança

O worker do Angular é registrado em build de produção e contexto seguro quando o dashboard autenticado é montado. A origem administrativa oficial fica desabilitada. O script `/pingochef-worker.js` deixa requisições externas diretamente com o navegador e delega as demais ao Angular. Dispositivos já controlados pelo script anterior migram na próxima visita com o build novo. Na origem compartilhada, o worker utiliza o shell apenas na navegação do painel, buscando a rede primeiro. Cardápios, QR Codes, administração, recuperação e confirmação continuam com navegação de rede.

O `ngsw.json` contém hashes de arquivos do build. O precache inclui o HTML estático, a entrada e os estilos. Chunks e ícones entram sob demanda. O worker não configura grupos de dados, interceptação de API para cache, cache de mídia de estabelecimentos ou sincronização offline. A disponibilidade offline do shell depende dos bundles já baixados. O estado de sessão e os dados continuam dependendo do backend. [Configuração do Angular Service Worker](https://angular.dev/ecosystem/service-workers/config)

## Implantação e atualizações

1. Publique o build Angular de produção na configuração atual da Vercel. Confira HTTPS, o rewrite da API e as respostas dos arquivos `/manifest.webmanifest`, `/ngsw.json`, `/pingochef-worker.js` e `/ngsw-worker.js`. Os arquivos devem chegar com o conteúdo esperado e revalidação habilitada. [Configuração da Vercel](https://vercel.com/docs/project-configuration/vercel-json)
2. Valide o painel instalado em um dispositivo de teste e o cardápio público em outro contexto. Confira o Cache Storage, as respostas da API vindas da rede e o login após troca de conta.
3. No deploy seguinte, volte a uma aba visível do painel. A verificação em primeiro plano tem intervalo mínimo de 30 minutos entre chamadas explícitas. O Angular também verifica versões ao navegar. A instalação de uma versão pronta aparece no painel e pede confirmação antes de recarregar. Alterações de design conhecidas e publicação em curso bloqueiam o recarregamento. Para outros formulários e operações, a confirmação pede que o proprietário salve e aguarde a conclusão primeiro. [Atualizações do Angular Service Worker](https://angular.dev/ecosystem/service-workers/communications)

## Recuperação e rollback

- Se uma versão ficar inconsistente, use o aviso de recuperação. Ele abre uma navegação de rede com `ngsw-bypass`. Se o painel não carregar, use `/dashboard?ngsw-bypass=1` em uma aba com conexão.
- Para voltar a uma versão anterior que já inclui PWA, republique aquele build completo, incluindo seus bundles e `ngsw.json`. Confira a atualização em um cliente com a versão anterior instalada.
- Para desativar a PWA, publique um build sem o registro e sem o link de instalação, servindo o conteúdo do `safety-worker.js` do Angular em **`/pingochef-worker.js`** e **`/ngsw-worker.js`**. Preserve os dois caminhos para clientes que só voltarem mais tarde. O worker de segurança cancela o registro e limpa os caches `ngsw:` sem encerrar a sessão BFF. Confirme isso em um navegador com a PWA instalada antes de concluir o rollback. [Operação e desativação do Angular Service Worker](https://angular.dev/ecosystem/service-workers/devops)
