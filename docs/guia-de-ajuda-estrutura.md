# Guias do PingoChef

O guia ajuda o responsável pelo estabelecimento a montar, publicar e cuidar do cardápio. Os nomes das seções acompanham os do painel.

## Organização

A página inicial reúne a busca, os primeiros passos e os assuntos por seção. Cada artigo terá um link próprio, para que possa ser compartilhado. A entrada no painel será em **Configurações → Central de ajuda → Guias rápidos**, onde já existe um espaço reservado. A proposta é que o guia possa ser aberto sem login, inclusive para quem precisa recuperar o acesso.

| Seção | Guias |
|---|---|
| Primeiros passos | Criar a conta, cadastrar o primeiro produto, conferir a prévia, publicar e copiar o link. |
| Painel → Início | Entender o resumo, acompanhar os próximos passos e usar as ações rápidas. |
| Painel → Menu | Criar, ordenar e ocultar categorias e subcategorias. Cadastrar, editar, mover, ordenar e excluir produtos. Mostrar ou ocultar preços, configurar promoções e destaques, cadastrar sabores, encaixar fotos, adicionar vídeos e escolher complementos para o carrinho. |
| Painel → Empresa | Editar nome, logo, contatos e redes sociais. Personalizar a tela de boas-vindas e configurar como o cliente faz o pedido, incluindo o WhatsApp. |
| Painel → Design | Escolher tema e estilo, ajustar cores e fontes, mudar os blocos e ícones do Início, adicionar imagem lateral, inserir avisos e configurar capas por categoria. Ativar curtidas, carrinho e sugestões. Entender quando salvar e quando publicar. |
| Painel → Analytics | Consultar os indicadores, escolher um período, entender origem das visitas, acessos por QR Code e desempenho dos produtos. Identificar os relatórios e a exportação disponíveis no plano. |
| Painel → QR Code | Criar, personalizar, baixar, imprimir, pausar e excluir um QR Code. Conferir o destino com a câmera do celular. |
| Painel → Prévia e publicação | Conferir a aparência, entender as alterações pendentes, publicar, compartilhar o link e retirar o cardápio do ar. |
| Painel → Configurações | Editar perfil, consultar o plano, mudar preferências, alterar senha, gerenciar dispositivos, importar e exportar cardápio, procurar suporte, enviar sugestões e gerenciar a conta. |
| Conta e planos | Entrar, recuperar a senha, consultar limites e entender por que um recurso aparece bloqueado. |
| O que o cliente vê | Navegar pelas categorias, buscar, abrir um produto, escolher sabor, curtir e montar um pedido quando a empresa disponibilizar essas opções. |
| Dúvidas comuns | Resolver casos como “salvei e não apareceu”, “meu produto sumiu”, “meu QR Code não abre” e “as sugestões não aparecem”. |

As instruções serão divididas em artigos curtos, com uma tarefa por página. Cada artigo mostra **Onde fica**, o **Passo a passo**, o **Resultado esperado** e, quando necessário, **Se não funcionar** e **Disponibilidade no plano**.

## Exemplo

### Mudei o design. Como coloco no ar?

**Onde fica:** painel → **Design**.

1. Faça as mudanças e clique em **Salvar alterações**.
2. Confira como ficou na **Prévia**.
3. Clique em **Publicar cardápio**.

Depois de publicar, abra o link do cardápio para conferir o que seus clientes vão ver.

## Forma de implementar

Uma rota no PingoChef, em `/ajuda`, com lista de assuntos e páginas individuais. O conteúdo fica junto do projeto para acompanhar as mudanças de nomes e recursos do painel. Uma página única seria rápida de começar, mas ficaria longa para consultar no celular. Um site separado exigiria manter outra publicação e outra navegação.

No computador, o índice pode ficar ao lado do artigo. No celular, a busca e os assuntos vêm antes do conteúdo. A busca aceita palavras com e sem acentos e nomes comuns como “capa” e “banner”. Os artigos mostram só as ações que o painel oferece. Funções internas da equipe PingoChef ficam fora do guia para estabelecimentos.
