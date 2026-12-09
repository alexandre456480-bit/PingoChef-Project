export interface HelpArticle {
  id: string;
  title: string;
  location: string;
  steps: string[];
  result: string;
  note?: string;
}

export interface HelpSection {
  id: string;
  title: string;
  summary: string;
  articles: HelpArticle[];
}

// IDs form public URLs. Keep them stable when updating the text.
export const helpSections: HelpSection[] = [
  {
    id: "primeiros-passos",
    title: "Primeiros passos",
    summary: "Do cadastro ao primeiro cardápio no ar.",
    articles: [
      {
        id: "criar-cardapio",
        title: "Criar seu primeiro cardápio",
        location: "Planos → Free",
        steps: [
          "Escolha a opção de começar no Free.",
          "Preencha os dados da sua conta e do estabelecimento.",
          "Entre no painel e cadastre seu primeiro produto.",
        ],
        result: "Você terá um cardápio para personalizar e publicar.",
      },
      {
        id: "cadastrar-primeiro-produto",
        title: "Cadastrar o primeiro produto",
        location: "Menu",
        steps: [
          "Crie uma categoria, como Bebidas ou Sobremesas.",
          "Abra a categoria e clique em Criar Primeiro Produto.",
          "Informe o nome, o preço e a descrição e clique em Salvar Produto.",
        ],
        result: "O produto aparecerá na categoria escolhida.",
      },
      {
        id: "publicar-primeira-vez",
        title: "Publicar e compartilhar o link",
        location: "Painel → Prévia",
        steps: [
          "Confira o cardápio na prévia.",
          "Clique em Publicar cardápio.",
          "Copie o link público e abra em outra aba para conferir.",
        ],
        result: "Compartilhe esse link nas redes sociais, no WhatsApp ou em materiais impressos.",
      },
    ],
  },
  {
    id: "inicio",
    title: "Início do painel",
    summary: "Resumo, próximos passos e atalhos.",
    articles: [
      {
        id: "resumo-painel",
        title: "Entender o resumo do painel",
        location: "Painel → Início",
        steps: [
          "Leia o resumo para ver a situação do seu cardápio.",
          "Veja os próximos passos sugeridos, se houver.",
          "Use Ações rápidas para ir direto ao que deseja fazer.",
        ],
        result: "Você consegue identificar o que falta para deixar o cardápio pronto.",
      },
    ],
  },
  {
    id: "menu",
    title: "Menu",
    summary: "Categorias, produtos, preços e fotos.",
    articles: [
      {
        id: "categorias",
        title: "Criar, ordenar e ocultar categorias",
        location: "Painel → Menu",
        steps: [
          "Crie uma categoria e dê um nome a ela.",
          "Use Organizar, arraste as categorias e salve a ordem.",
          "Para esconder uma categoria, use a opção de visibilidade da categoria.",
        ],
        result: "Ocultar uma categoria também esconde os produtos dela do cardápio público.",
      },
      {
        id: "subcategorias",
        title: "Criar e editar subcategorias",
        location: "Painel → Menu → Categoria",
        steps: [
          "Abra a categoria que quer dividir.",
          "Adicione uma subcategoria e dê um nome a ela.",
          "Ao editar um produto, selecione a subcategoria correspondente.",
        ],
        result: "Os produtos ficam agrupados dentro da categoria.",
      },
      {
        id: "editar-produtos",
        title: "Editar, mover e ordenar produtos",
        location: "Painel → Menu",
        steps: [
          "Abra a categoria e clique em Editar no produto.",
          "Para mover o produto, troque a categoria ou subcategoria e salve.",
          "Para mudar a ordem da lista, segure a alça de seis pontos e arraste o produto.",
        ],
        result: "O produto fica no grupo e na posição escolhidos.",
      },
      {
        id: "excluir-produtos",
        title: "Excluir um ou vários produtos",
        location: "Painel → Menu",
        steps: [
          "Para excluir um produto, use a ação Excluir no item.",
          "Para excluir vários, ative a seleção, marque os itens e use a ação de excluir selecionados.",
          "Confira os itens antes de confirmar.",
        ],
        result: "Os itens selecionados são removidos do catálogo.",
      },
      {
        id: "precos-promocoes",
        title: "Configurar preços, promoções e destaques",
        location: "Painel → Menu → Editar produto",
        steps: [
          "Preencha o preço normal ou use a opção de ocultar o preço.",
          "Para uma oferta, informe o preço promocional.",
          "Para destacar o produto, escolha o tipo de destaque e salve.",
        ],
        result: "O cardápio exibe os preços e destaques que você configurou.",
      },
      {
        id: "sabores",
        title: "Adicionar sabores a um produto",
        location: "Painel → Menu → Editar produto → Sabores",
        steps: [
          "Adicione as opções, como frango, cupim e picanha.",
          "Informe um preço por sabor apenas se ele for diferente do preço do produto.",
          "Salve e confira a seleção na visualização do item.",
        ],
        result: "O cliente escolhe um sabor por unidade e pode adicionar outro sabor separadamente.",
      },
      {
        id: "fotos-produtos",
        title: "Adicionar e enquadrar uma foto",
        location: "Painel → Menu → Editar produto",
        steps: [
          "Selecione a imagem do produto.",
          "No editor de imagem, ajuste a posição dentro da moldura e confirme.",
          "Salve o produto e confira o resultado na prévia.",
        ],
        result: "O enquadramento escolhido aparece no cardápio.",
      },
      {
        id: "videos-produtos",
        title: "Adicionar ou trocar um vídeo",
        location: "Painel → Menu → Editar produto",
        steps: [
          "Escolha o vídeo nos controles de mídia do produto.",
          "Aguarde o envio e o processamento.",
          "Confira a reprodução antes de compartilhar o cardápio.",
        ],
        result: "A substituição fica pronta após o processamento.",
        note: "O envio de vídeo e a quantidade disponível dependem do plano.",
      },
      {
        id: "complementos",
        title: "Escolher complementos para o carrinho",
        location: "Painel → Menu → Editar produto → Sugestões para acompanhar",
        steps: [
          "Salve o produto principal e abra a seção de sugestões.",
          "Adicione até três complementos e organize a prioridade.",
          "Em Design → Recursos do Cardápio, ative Carrinho e Sugestões no carrinho e publique.",
        ],
        result: "Uma sugestão elegível pode aparecer cerca de dois segundos após o cliente abrir o carrinho.",
      },
    ],
  },
  {
    id: "empresa",
    title: "Empresa",
    summary: "Identidade, boas-vindas e pedidos.",
    articles: [
      {
        id: "identidade-contatos",
        title: "Atualizar logo, contatos e redes sociais",
        location: "Painel → Empresa",
        steps: [
          "Abra a seção correspondente e atualize as informações.",
          "Confira o enquadramento da logo e revise os links.",
          "Clique em Salvar e Sincronizar e revise a prévia antes de publicar.",
        ],
        result: "A nova configuração fica disponível para a próxima publicação.",
      },
      {
        id: "tela-boas-vindas",
        title: "Personalizar a tela de boas-vindas",
        location: "Painel → Empresa",
        steps: [
          "Abra as opções da tela de entrada.",
          "Escolha um fundo com as cores da empresa ou use uma imagem.",
          "Salve e veja como a logo e o botão Ver Cardápio aparecem na prévia.",
        ],
        result: "A tela de entrada fica com a identidade do seu negócio.",
      },
      {
        id: "pedidos-whatsapp",
        title: "Receber pedidos pelo WhatsApp",
        location: "Painel → Empresa → Configurações de pedido",
        steps: [
          "Ative a opção de receber pedidos e escolha WhatsApp.",
          "Preencha o número e revise o texto do botão, se desejar.",
          "Salve, publique e teste o botão usando um carrinho com produtos.",
        ],
        result: "O cardápio abre o WhatsApp com a mensagem preparada. O cliente precisa tocar em Enviar.",
      },
    ],
  },
  {
    id: "design",
    title: "Design",
    summary: "Aparência e recursos do cardápio.",
    articles: [
      {
        id: "temas-estilos",
        title: "Escolher um tema e um estilo",
        location: "Painel → Design → Template",
        steps: [
          "Abra Estilos para escolher a organização dos elementos.",
          "Abra Temas para escolher a aparência e os detalhes visuais.",
          "Confira a combinação na prévia e salve. Use a opção sem tema ou sem estilo para retirar a escolha correspondente.",
        ],
        result: "Você consegue combinar aparência e organização.",
        note: "A publicação de determinados temas depende do plano.",
      },
      {
        id: "cores-fontes",
        title: "Ajustar as cores e fontes",
        location: "Painel → Design",
        steps: [
          "Em Paleta de Cores, escolha uma combinação e ajuste as cores que desejar.",
          "Em Tipografia, escolha as fontes dos títulos e do texto.",
          "Confira a leitura na prévia e salve.",
        ],
        result: "As cores e fontes ficam prontas para publicar.",
      },
      {
        id: "blocos-inicio",
        title: "Organizar os blocos e ícones do Início",
        location: "Painel → Design → Blocos da Página",
        steps: [
          "Escolha quais blocos deseja mostrar e ajuste a ordem.",
          "Use Ícones da Página Inicial para personalizar os ícones exibidos.",
          "Confira a ordem e os itens na prévia antes de salvar.",
        ],
        result: "A aba Início apresenta os blocos escolhidos conforme o conteúdo disponível.",
      },
      {
        id: "imagem-lateral",
        title: "Adicionar a imagem lateral do Início",
        location: "Painel → Design → Blocos da Página",
        steps: [
          "Localize a imagem da primeira seção de produtos e escolha o arquivo.",
          "Ajuste o enquadramento na moldura vertical.",
          "Salve e veja como a imagem fica ao lado dos produtos na prévia.",
        ],
        result: "A imagem aparece na primeira seção de produtos disponível no Início.",
      },
      {
        id: "avisos",
        title: "Mostrar um aviso aos clientes",
        location: "Painel → Design → Descrição de Apresentação",
        steps: [
          "Ative a descrição de apresentação.",
          "Escreva um título e um texto curto, como um horário especial.",
          "Salve e confira a aba Início.",
        ],
        result: "O texto aparece na apresentação do cardápio.",
      },
      {
        id: "capas",
        title: "Configurar a capa do Início ou de uma categoria",
        location: "Painel → Design → Banners da Hero Section",
        steps: [
          "Selecione Início ou a categoria que deseja editar.",
          "Escolha onde a capa do Início deve aparecer e adicione os banners.",
          "Confira se a capa está habilitada, ajuste a ordem e salve.",
        ],
        result: "O Início e as categorias exibem as capas conforme a configuração escolhida.",
      },
      {
        id: "recursos-cardapio",
        title: "Ativar curtidas, carrinho e sugestões",
        location: "Painel → Design → Recursos do Cardápio",
        steps: [
          "Ative apenas os recursos que deseja oferecer.",
          "Para usar sugestões, mantenha o carrinho ativo e cadastre complementos nos produtos.",
          "Salve, publique e teste o fluxo no cardápio público.",
        ],
        result: "Os recursos ativados ficam disponíveis ao cliente depois da publicação.",
      },
    ],
  },
  {
    id: "analytics",
    title: "Analytics",
    summary: "Visitas, origens e desempenho.",
    articles: [
      {
        id: "indicadores",
        title: "Consultar indicadores do cardápio",
        location: "Painel → Analytics",
        steps: [
          "Escolha o período que deseja analisar.",
          "Leia os indicadores e abra os relatórios disponíveis.",
          "Compare os produtos mais vistos e os dados por período, quando disponíveis.",
        ],
        result: "Você consegue identificar quais produtos despertam mais interesse.",
        note: "Os indicadores, relatórios e opções de exportação variam por plano.",
      },
      {
        id: "origem-visitas",
        title: "Entender de onde vêm as visitas",
        location: "Painel → Analytics",
        steps: [
          "Escolha o período e abra a análise por origem.",
          "Use os filtros disponíveis para separar as visitas.",
          "Compare com os dados de QR Code quando esse relatório estiver disponível.",
        ],
        result: "O relatório ajuda a identificar os canais que levam clientes ao cardápio. Quando a origem não chega ao PingoChef, a visita pode aparecer como direta.",
      },
    ],
  },
  {
    id: "qr",
    title: "QR Code",
    summary: "Crie e use códigos para abrir o cardápio.",
    articles: [
      {
        id: "criar-qr",
        title: "Criar, personalizar e baixar um QR Code",
        location: "Painel → QR Code",
        steps: [
          "Abra a criação de um novo código.",
          "Dê um nome e personalize a aparência, se o plano permitir.",
          "Salve, baixe e teste com a câmera do celular antes de imprimir.",
        ],
        result: "Ao escanear, o cliente abre o cardápio publicado.",
        note: "Geração, quantidade e personalização dependem do plano.",
      },
      {
        id: "gerenciar-qr",
        title: "Pausar ou excluir um QR Code",
        location: "Painel → QR Code → Seus QR Codes",
        steps: [
          "Identifique o código pelo nome e confira se é o correto.",
          "Use a opção de pausar para desativá-lo temporariamente.",
          "Use Excluir apenas se não for mais usar aquele código.",
        ],
        result: "O código pausado ou excluído deixa de funcionar. Considere os materiais já impressos antes de confirmar.",
      },
    ],
  },
  {
    id: "publicacao",
    title: "Prévia e publicação",
    summary: "Confira o que os clientes podem ver.",
    articles: [
      {
        id: "visualizar-previa",
        title: "Conferir o cardápio na prévia",
        location: "Painel → Prévia",
        steps: [
          "Abra a prévia para conferir as mudanças no visual.",
          "Navegue pelo Início e pelas categorias e abra alguns produtos.",
          "Revise o texto, as imagens e os recursos que você ativou.",
        ],
        result: "Você consegue revisar a aparência antes de publicar.",
      },
      {
        id: "salvar-publicar",
        title: "Salvar alterações e atualizar o cardápio público",
        location: "Painel → Design ou Empresa",
        steps: [
          "Clique em Salvar alterações no Design ou em Salvar e Sincronizar na Empresa.",
          "Confira o resultado na prévia.",
          "Clique em Publicar cardápio para atualizar a versão pública.",
        ],
        result: "O cardápio público passa a mostrar a versão publicada.",
      },
      {
        id: "desligar-cardapio",
        title: "Desligar o cardápio público",
        location: "Painel → Prévia",
        steps: [
          "Abra a prévia e localize a opção de desligar o cardápio.",
          "Confirme para tirar a versão pública do ar.",
          "Quando quiser voltar, confira a prévia e publique novamente.",
        ],
        result: "O link público fica indisponível enquanto o cardápio estiver desligado.",
      },
    ],
  },
  {
    id: "configuracoes",
    title: "Configurações",
    summary: "Perfil, preferências, segurança e dados.",
    articles: [
      {
        id: "perfil-preferencias",
        title: "Editar o perfil e mudar o tema do painel",
        location: "Painel → Configurações",
        steps: [
          "Abra Minha conta para consultar seu perfil e editar os campos disponíveis.",
          "Abra Preferências para mudar a aparência do painel.",
        ],
        result: "O tema do painel muda a sua interface. Use Design para mudar o cardápio dos clientes.",
      },
      {
        id: "plano-assinatura",
        title: "Consultar seu plano e seus limites",
        location: "Painel → Configurações → Plano e assinatura",
        steps: [
          "Confira qual plano está ativo.",
          "Veja o uso e os limites dos recursos disponíveis.",
          "Abra a página de planos se quiser comparar as opções.",
        ],
        result: "Você consegue entender por que um recurso pode estar bloqueado.",
      },
      {
        id: "seguranca-dispositivos",
        title: "Alterar a senha ou encerrar uma sessão",
        location: "Painel → Configurações → Segurança",
        steps: [
          "Para mudar a senha, informe a atual e a nova e confirme.",
          "Confira os dispositivos conectados.",
          "Encerre a sessão de um dispositivo que você não reconhece.",
        ],
        result: "Você controla os acessos vinculados à sua conta.",
      },
      {
        id: "importar-exportar",
        title: "Exportar ou importar um cardápio",
        location: "Painel → Configurações → Dados e privacidade",
        steps: [
          "Use Exportar para baixar o arquivo do cardápio.",
          "Ao importar, selecione o arquivo e confira o resumo e o tipo de importação.",
          "Revise o resultado antes de publicar.",
        ],
        result: "A importação completa pode substituir o catálogo. Exporte uma cópia antes se precisar preservar o conteúdo atual. Vídeos ficam fora do arquivo.",
      },
      {
        id: "suporte-sugestoes",
        title: "Pedir ajuda ou enviar uma sugestão",
        location: "Painel → Configurações → Central de ajuda",
        steps: [
          "Use Problemas e sugestões e escolha o tipo de mensagem.",
          "Para um problema, descreva onde aconteceu e revise o e-mail preparado.",
          "Para sugerir uma melhoria, escreva a ideia e envie pelo painel.",
        ],
        result: "O relato abre um e-mail para você enviar. A sugestão enviada pelo painel é anônima.",
      },
      {
        id: "gerenciar-conta",
        title: "Entender a exclusão de conta",
        location: "Painel → Configurações → Gerenciar conta",
        steps: [
          "Abra os controles da conta e leia as informações sobre a exclusão.",
          "Confira os dados e as consequências apresentadas antes de confirmar.",
          "Se quiser guardar uma cópia, use Exportar em Dados e privacidade antes de solicitar a exclusão.",
        ],
        result: "A exclusão só é solicitada depois da confirmação no painel.",
      },
    ],
  },
  {
    id: "conta",
    title: "Conta e planos",
    summary: "Acesso e recursos disponíveis.",
    articles: [
      {
        id: "entrar",
        title: "Entrar na conta",
        location: "Página de login",
        steps: [
          "Informe o e-mail usado no cadastro e sua senha.",
          "Toque em Entrar.",
          "Em um dispositivo pessoal, você pode marcar Manter conectado se essa opção estiver disponível.",
        ],
        result: "O painel abre quando os dados estão corretos e a conta está disponível.",
      },
      {
        id: "recuperar-senha",
        title: "Recuperar a senha",
        location: "Página de login → Esqueci minha senha",
        steps: [
          "Informe o e-mail da conta e siga as instruções da tela.",
          "Se receber o link de recuperação, use-o para definir a nova senha.",
          "Volte à página de login e entre com a nova senha.",
        ],
        result: "Se precisar de ajuda com o acesso, entre em contato com a equipe.",
      },
      {
        id: "recursos-plano",
        title: "Entender um recurso bloqueado",
        location: "Planos ou Configurações → Plano e assinatura",
        steps: [
          "Identifique o recurso que você quer usar.",
          "Confira o plano atual e os recursos disponíveis na comparação de planos.",
          "Se o painel permitir uma prévia, confira o resultado antes de decidir.",
        ],
        result: "O painel informa quando o uso ou a publicação exige outro plano.",
      },
    ],
  },
  {
    id: "cliente",
    title: "O que o cliente vê",
    summary: "O caminho de quem abre seu cardápio.",
    articles: [
      {
        id: "navegar-buscar",
        title: "Navegar e buscar produtos",
        location: "Cardápio público",
        steps: [
          "Escolha uma categoria para ver os produtos dela.",
          "Use a lupa para buscar pelo nome em todas as categorias.",
          "Abra o produto para ver os detalhes disponíveis.",
        ],
        result: "O cliente pode encontrar um produto sem saber em qual categoria ele está.",
      },
      {
        id: "interagir-produto",
        title: "Curtir e escolher um sabor",
        location: "Cardápio público → Produto",
        steps: [
          "Abra o produto para ver a descrição e o preço, quando exibido.",
          "Se houver sabores, escolha o seu antes de adicionar ao carrinho.",
          "Use o coração para curtir se o estabelecimento tiver ativado esse recurso.",
        ],
        result: "O carrinho identifica a opção escolhida quando ela é adicionada.",
      },
      {
        id: "montar-pedido",
        title: "Montar o carrinho e enviar o pedido",
        location: "Cardápio público → Carrinho",
        steps: [
          "Adicione os produtos e abra o carrinho.",
          "Revise as opções, quantidades e valores.",
          "Use o botão de pedido se a empresa disponibilizar esse recurso. No WhatsApp, revise e envie a mensagem.",
        ],
        result: "O pedido segue o canal definido pelo estabelecimento.",
      },
    ],
  },
  {
    id: "duvidas",
    title: "Dúvidas comuns",
    summary: "Respostas para problemas frequentes.",
    articles: [
      {
        id: "salvei-nao-apareceu",
        title: "Salvei e a mudança não apareceu",
        location: "Painel → Prévia",
        steps: [
          "Confira se a alteração está salva e aparece na prévia.",
          "Clique em Publicar cardápio e aguarde a confirmação.",
          "Abra o link público novamente e confira.",
        ],
        result: "As mudanças salvas de Empresa e Design vão ao ar após publicar.",
      },
      {
        id: "produto-sumiu",
        title: "Meu produto sumiu do cardápio",
        location: "Painel → Menu",
        steps: [
          "Confira se o produto ainda está na categoria esperada.",
          "Verifique a disponibilidade do produto e se a categoria está visível.",
          "Se o problema continuar, confira se está olhando o link público da empresa correta.",
        ],
        result: "O cardápio omite os produtos de categorias ocultas.",
      },
      {
        id: "qr-nao-abre",
        title: "Meu QR Code não abre",
        location: "Painel → QR Code",
        steps: [
          "Verifique se o cardápio está publicado e se o código está ativo.",
          "Experimente escanear a imagem original com a câmera e boa iluminação.",
          "Confira se o endereço direto do cardápio abre no celular.",
        ],
        result: "Se só o código impresso falhar, baixe novamente e teste uma impressão maior.",
      },
      {
        id: "sugestao-nao-aparece",
        title: "A sugestão não aparece no carrinho",
        location: "Painel → Menu e Design",
        steps: [
          "Confirme que carrinho e sugestões estão ligados e que o cardápio está publicado.",
          "Adicione ao carrinho um produto que tenha complementos cadastrados.",
          "Verifique se o complemento está disponível, tem preço público e ainda não está no carrinho. Abra o carrinho e aguarde alguns segundos.",
        ],
        result: "A sugestão só aparece quando há um complemento que atende às condições.",
      },
    ],
  },
];
