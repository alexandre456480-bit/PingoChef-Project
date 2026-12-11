import type { ActiveSection } from '../components/sidebar/sidebar.component';

export interface TutorialContext { qr: boolean; analytics: boolean; categories: boolean; mobile: boolean }
export interface TutorialStep {
  id: string;
  section: ActiveSection;
  target?: string | ((context: TutorialContext) => string | undefined);
  title: string;
  description: string;
  note?: string;
  mascot: 1 | 2 | 3 | 4;
  placement?: 'bottom' | 'top' | 'right' | 'left';
  prepare?: 'subcategory' | 'preview' | 'resources';
  condition?: (context: TutorialContext) => boolean;
}
export const TUTORIAL_STEPS: readonly TutorialStep[] = [
  { id: 'welcome', section: 'dashboard', title: 'Bem-vindo ao PingoChef!', mascot: 1,
    description: 'Veja onde editar seus produtos, personalizar o visual e publicar seu cardápio. Se você acabou de passar pelos Primeiros passos, pode continuar com o que já montou.',
    note: 'Você pode rever o guia em Configurações → Central de ajuda → Reiniciar tutorial.' },
  { id: 'home', section: 'dashboard', target: 'home', title: 'Tudo começa por aqui', mascot: 2,
    description: 'No Início, confira se seu cardápio está online, o uso do plano e o que falta para concluir a configuração. Use as Ações rápidas para acessar as principais áreas.' },
  { id: 'company', section: 'empresa', target: 'company', title: 'Apresente seu estabelecimento', mascot: 2,
    description: 'Abra os grupos de Empresa para editar logo, dados, redes sociais e a tela de boas-vindas. Em Pedidos, configure o WhatsApp ou outro destino disponível para receber pedidos.' },
  { id: 'company-save', section: 'empresa', target: 'company-save', title: 'Salve os dados da empresa', mascot: 3,
    description: 'Use Salvar e Sincronizar para guardar os dados da empresa. Quando quiser mostrar essas mudanças aos clientes, clique em Publicar Cardápio.' },
  { id: 'categories', section: 'menu', target: 'new-category', title: 'Organize por categorias', mascot: 2,
    description: 'Em Nova Categoria, escolha nome, ícone ou imagem e formato de exibição. Use Organizar para mudar a ordem e o ícone de olho para ocultar ou mostrar uma categoria junto com seus produtos.' },
  { id: 'subcategories', section: 'menu', prepare: 'subcategory', target: ctx => ctx.categories ? 'subcategories' : undefined,
    title: 'Um pouco mais de organização', mascot: 2,
    description: 'Selecione uma categoria para criar grupos menores. Por exemplo, em Bebidas você pode separar Cervejas e Sem álcool.' },
  { id: 'products', section: 'menu', target: 'new-product', title: 'Dê vida ao seu cardápio', mascot: 2,
    description: 'Em Novo Produto, abra os grupos para preencher dados, preços, foto e destaque. Use Sabores e opções para oferecer variações com preço próprio, se precisar.',
    note: 'Na lista, arraste pelos seis pontos para reorganizar os produtos ou use Excluir vários para selecionar itens.' },
  { id: 'design', section: 'design', target: 'design', title: 'Personalize cada detalhe', mascot: 2,
    description: 'Abra Template. O tema define o visual e o estilo organiza a posição e o formato dos elementos. Confira as combinações na prévia. O Free inclui todos os estilos e os temas Vitrine Viva e Vidro Líquido.',
    note: 'Para montar o Início, ajuste os Blocos da Página, a descrição de apresentação e os Banners da Hero Section.' },
  { id: 'design-save', section: 'design', target: 'design-save', title: 'Guarde suas escolhas', mascot: 3,
    description: 'Use Salvar Alterações (Salvar e Sincronizar no celular) para guardar o Design. O público continua vendo a última versão publicada.' },
  { id: 'preview', section: 'design', prepare: 'preview', target: ctx => ctx.mobile ? 'preview-mobile' : 'preview-desktop', placement: 'left',
    title: 'Veja com os olhos do cliente', mascot: 2,
    description: 'Confira o rascunho na prévia. Em telas menores, abra pelo ícone de celular. Se o cardápio já está online, use Desligar cardápio na prévia para suspender o acesso até publicar de novo.' },
  { id: 'resources', section: 'design', target: 'resources', prepare: 'resources', title: 'Escolha a experiência', mascot: 3,
    description: 'Em Recursos, configure Curtidas, Carrinho e Sugestões no carrinho. Para indicar complementos, edite um produto salvo e abra Sugestões para acompanhar.',
    note: 'Com o WhatsApp configurado em Empresa → Pedidos, o cliente pode enviar o pedido a partir do carrinho.' },
  { id: 'publish', section: 'design', target: 'publish-menu', title: 'Pronto para publicar?', mascot: 3,
    description: 'Clique em Publicar Cardápio para colocar a versão atual no ar. Depois de editar Empresa, Menu ou Design, publique novamente para que seus clientes vejam as mudanças.',
    note: 'Se ficarem alterações pendentes, o painel lembra você de publicar.' },
  { id: 'link', section: 'dashboard', target: 'menu-link', title: 'Compartilhe seu cardápio', mascot: 2,
    description: 'Depois de publicar, vá a Início → Ações rápidas para copiar o link ou abrir o cardápio e conferir a versão que seus clientes veem.' },
  { id: 'qr', section: 'qr', target: 'qr', condition: ctx => ctx.qr, title: 'Seu cardápio em cada mesa', mascot: 2,
    description: 'Crie um QR Code, personalize conforme o plano, salve, baixe em PNG ou SVG e teste a leitura no celular antes de imprimir.',
    note: 'A prévia e os downloads representam a versão salva. Atualize as mudanças antes de baixar. O cardápio precisa estar publicado para o QR funcionar publicamente.' },
  { id: 'analytics', section: 'analytics', target: 'analytics', condition: ctx => ctx.analytics,
    title: 'Aprenda com seus clientes', mascot: 3,
    description: 'Escolha um período e use os filtros para acompanhar as métricas do seu plano, como acessos e produtos mais vistos. As estatísticas de navegação dependem da autorização dos visitantes.',
    note: 'Se você oferece sugestões ou pedidos, confira também os cliques nesses recursos quando as métricas estiverem disponíveis.' },
  { id: 'finish', section: 'dashboard', title: 'Tudo pronto para começar!', mascot: 4,
    description: 'Confira como ficou na prévia, publique quando estiver pronto e compartilhe o link com seus clientes.',
    note: 'Para rever o guia, vá a Configurações → Central de ajuda → Reiniciar tutorial.' },
];
