# Beta Privado

O modo começa ativado pela migration `20261209020000_private_beta.sql`. Em staging, aplique a migration e publique a API e o frontend juntos. Na Vercel, o backend usa a variável existente `INVITATION_HASH_SECRET` (ao menos 32 caracteres aleatórios). Preserve a chave usada pelos convites já emitidos. O limite de tentativas usa a infraestrutura de quotas existente e sua `OWNER_SESSION_ENCRYPTION_KEY`. Nenhuma variável nova, rotina agendada ou serviço externo é necessário.

No painel interno, abra **Convites → Gerar convite**. Preencha o e-mail autorizado se quiser limitar o cadastro a esse endereço. O código de uso único é exibido uma vez. Para abrir ou fechar o cadastro, use **Modo Beta Privado** e confirme sua senha administrativa.

Aplique também `20261210010000_invitation_plan_access.sql` antes de publicar a API que envia o plano e a duração. A **validade do código** determina até quando é possível resgatá-lo. Escolha **Free** para criar a conta no plano gratuito ou **Basic, Medium ou Pro** para conceder entre 1 e 365 dias de acesso a partir do cadastro. Convites já emitidos continuam concedendo Free. Com o cadastro aberto, o convidado pode escolher **Tenho um código de convite** no formulário.

O painel do proprietário mostra os dias restantes em **Início → Plano e uso**. O banco encerra o benefício no prazo mesmo sem executar rotinas agendadas. A conta volta ao Free e preserva os produtos e categorias cadastrados. Os limites passam a valer para novas inclusões, e os recursos de plano pago seguem as mesmas regras de acesso do restante da plataforma.

No Supabase, mantenha o cadastro nativo e o login anônimo desativados, inclusive com o beta desligado. A API do PingoChef controla o cadastro público e cria usuários pelo método administrativo do Auth. O trigger rejeita inserções sem uma tentativa autorizada enquanto o beta está ativo, inclusive criações manuais de novas identidades pelo dashboard. Contas e sessões existentes seguem o fluxo normal.

Em staging, verifique o cadastro completo pelo Auth real, o login de uma conta existente, a recuperação, os cardápios públicos e o bloqueio do cadastro nativo. O banco vincula e consome o convite no mesmo commit que cria a nova conta e o estabelecimento. A restrição opcional por e-mail compara o endereço informado. A política atual de cadastro sem envio de código por e-mail continua em vigor.
