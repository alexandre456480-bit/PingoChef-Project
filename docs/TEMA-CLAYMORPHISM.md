# Tema Claymorphism

**Localização no painel** · Design → Template → Temas → Claymorphism.

## Arquitetura

O catálogo registra `claymorphism` como tema compatível com os sete estilos. O renderer mantém a geometria usada pelo tema neutro e aplica o acabamento por `data-menu-theme="claymorphism"`. Selecionar o tema altera somente `template_key`. O estilo continua em `custom_config.layout_style`, e as cores, fontes, seções, imagens e ícones usam os campos existentes.

O CSS mistura as cores semânticas da paleta com luz difusa e sombra. Relevos internos e externos dão volume às placas de título e às subcategorias. A imagem lateral da primeira seção recebe um contorno fino aplicado diretamente à foto. Os controles mantêm as áreas clicáveis, os estados ativos e o foco. As transições respeitam movimento reduzido.

| Estilo | Acabamento |
| --- | --- |
| Padrão | Contorno de quatro lados e acabamento vertical nas fotos. |
| Capa em Arco | Faixa volumétrica seguindo a curva convexa, medalhão e detalhes arredondados. |
| Marca na Capa | Borda fina com relevo à direita para deixar a fotografia e a marca em evidência. |
| Imersão | Frisos nas extremidades e peças táteis nas categorias. |
| Capa Assinatura | Faixa pintada com a mesma elipse do recorte existente e medalhão discreto. |
| Vitrine | Friso reto sob a capa e acabamentos pequenos para a grade de duas colunas. |
| Essencial | Borda fina, relevo reduzido e acabamento circular acompanhando as fotos. |

A implementação segue o formato real de cada layout, incluindo os raios que o tema neutro usa como fallback. Avisos, títulos, subcategorias, seções comerciais, galeria, carrinho e rodapé recebem acabamento compartilhado. Os componentes e gatilhos da cortina ficam fora desse escopo.

## Integração

- `menu-templates.ts` e `template-collections.ts` registram o tema. `design-editor.component.ts` estiliza a miniatura com as cores da prévia.
- `public-menu-clay-theme.css` concentra os acabamentos. `public-menu-view.component.ts` usa a estrutura neutra e `product-media-gallery.component.ts` recebe o acabamento decorativo por propriedades CSS.
- `backend/src/constants/menu-template.ts` aceita e normaliza o tema. A regra comercial existente permite prévia no Free e publicação no Basic ou superior.
- `20261229000000_add_claymorphism_template.sql` amplia a lista da restrição existente e consta no manifesto de migrations. A aplicação no banco é etapa da publicação. Os dados existentes dispensam conversão.

## Como validar

Execute `clay-theme.spec.ts` para comparar dimensões, raios, grade, cores e fontes com o tema neutro em Início e Categoria. O teste gera `inicio.png` e `categoria.png` para cada estilo e projeto do Chromium. `template-preview.spec.ts` cobre seleção, prévia, salvamento e recarga do painel com a API simulada. Os testes da API verificam persistência e regra comercial.

O build de produção passou. Foram 18 cenários aprovados no Chromium, com 28 capturas de Início e Categoria entre desktop e mobile, duas paletas personalizadas e larguras de 320 px a desktop. A API passou em 99 testes e o manifesto validou 88 migrations. Na suíte unitária do frontend, 41 testes passaram e um falhou. O contraste de texto na cor primária da Midnight Ruby mede 4,47:1, abaixo do limite de 4,5:1 do teste. A mesma falha foi reproduzida no checkout anterior.

## Medições

Comparação entre builds de produção locais, com as mesmas dependências. A medição soma o JavaScript da entrada, da rota pública e do renderer, seguindo os imports estáticos e contando cada arquivo uma vez.

| Métrica | Antes | Com a implementação |
| --- | ---: | ---: |
| JavaScript público bruto | 1.422.789 B | 1.433.515 B |
| JavaScript público gzip | 265.065 B | 266.315 B |
| CSS global | 29.731 B | 29.731 B |

O CSS do tema ocupa 7.817 B no bundle bruto do renderer. Neutro e Claymorphism usam o mesmo bundle e os mesmos assets do estabelecimento. LCP, INP, CLS, custo de pintura e Safari em aparelho físico ficam fora desta medição.
