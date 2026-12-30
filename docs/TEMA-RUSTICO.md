# Rústico · Rustic Craft

## Implementação

O editor registra `rustic-craft` em **Culturas e ambientes** (`frontend/src/app/constants/menu-templates.ts` e `template-collections.ts`). A miniatura em `design-editor.component.ts` usa as cores do rascunho com moldura dupla e cantoneira `rustic-corners.svg` não distorcida. O componente público e a prévia compartilham `public-menu-rustic-craft-theme.css`, isolado sob `.menu-viewport[data-menu-theme="rustic-craft"][data-template]`, mantendo `data-menu-layout` como dono exclusivo da estrutura.

No servidor, `backend/src/constants/menu-template.ts` e `backend/src/__tests__/design-settings.test.ts` validam a chave e sua combinação com os sete estilos. A migração `supabase/migrations/20261229030000_add_rustic_craft_template.sql` (registrada em `manifest.json`) amplia o `CHECK` sem alterar registros existentes. Nenhum deploy ou alteração em banco remoto foi realizado.

## Linguagem visual e tokens

Derivação cromática 100% dinâmica via `color-mix()` (sem marrom, bege, madeira ou fonte fixa):

- `--rc-ink`, `--rc-ink-deep`, `--rc-foil`, `--rc-paper`, `--rc-paper-soft`, `--rc-line`, `--rc-faint`, `--rc-hi`, `--rc-shadow`, `--rc-hero-ink`
- Receitas reutilizáveis: `--rc-print` (tinta artesanal), `--rc-matte` (superfície fosca), `--rc-hatch` / `--rc-crosshatch` (hachuras de gravura), `--rc-frame` (moldura dupla via `box-shadow`), `--rc-stamp` / `--rc-card-stamp` (etiqueta/selo preservando o box model)
- Escala responsiva: `--rc-cs` (cantoneiras hero), `--rc-ccs` (cantoneiras secundárias), reduzidas em `@media (max-width: 390px)` e com `prefers-reduced-motion: reduce`.

## Biblioteca SVG (`frontend/public/menu-ornaments/`)

Oito máscaras SVG monocromáticas leves, estáticas e reutilizáveis (sem `feTurbulence` nem `preserveAspectRatio="none"` nas cantoneiras):

- `rustic-corners.svg` (TR), `rustic-corner-tl.svg` (TL), `rustic-corner-bl.svg` (BL), `rustic-corner-br.svg` (BR): cantoneira xilogravura/letterpress `56×56` com moldura dupla chanfrada, traços radiais, losango e marca de registro.
- `rustic-rule.svg`: separador letterpress `220×14` com linhas duplas afuniladas, hachuras inclinadas e roseta losangular dupla.
- `rustic-fibers.svg`: textura repetível de fibras de papel artesanal `160×160` (`opacity: .048` no fundo e avisos).
- `rustic-seal.svg`: carimbo circular `120×120` com aro tracejado e marcadores cardeais (logos circulares).
- `rustic-stamp-sq.svg`: selo quadrado arredondado `100×100` com cantos de registro (logos quadradas).

## Adaptações nos sete estilos

| Estilo | Direção artística | Intensidade | Acabamento principal |
| --- | --- | --- | --- |
| Padrão | Rústico Artesanal | Média | Três cantoneiras (BL livre para a logo), moldura `--rc-frame`, selo quadrado e hachura superior. |
| Capa em Arco | Rústico Tradicional | Média-alta | Três filetes acompanhando o arco inferior, duas cantoneiras superiores, medalhão circular e fotos com contorno duplo. |
| Marca na Capa | Rústico Fotográfico | Média | Cantoneiras e hachura apenas à direita, preservando logo e degradê esquerdo. |
| Imersão | Rústico Editorial | Alta | Quatro cantoneiras expressivas, separador na base, hachuras laterais, medalhão circular e moldura fotográfica dupla. |
| Capa Assinatura | Rústico Premium | Média-baixa | Duplo arco côncavo concêntrico acompanhando a máscara original, duas cantoneiras finas e filetes gravados nas linhas laterais. |
| Vitrine | Rústico Colecionável | Média | Faixa reta de hachura + linhas duplas na base da hero, selo quadrado centralizado e ornamentos enxutos na grade de duas colunas. |
| Essencial | Rústico Minimalista | Baixa | Uma cantoneira discreta, aviso com detalhe vertical, fotos circulares com anel duplo e cards limpos. |

Todos os elementos decorativos usam `pointer-events: none`, não alteram a cortina de entrada, não aplicam filtros nas fotos e preservam integralmente paleta, tipografia, ícones, dimensões e ordem dos blocos configurados pelo cliente.

## Modal de detalhes e molduras fotográficas

- **Molduras de imagem nos cards**: passe-partout duplo interno (`::before`) + cantoneiras xilogravadas (`::after`) sem alterar crop ou aspect ratio — diagonais nos cards padrão, quatro cantos em promoções/combos/chef/banner lateral/`immersive-cover`, lado esquerdo em `product-gallery` (deixando o botão de curtir livre) e duplo anel circular em `compact-menu`.
- **Visualização do item (`.product-modal-sheet`)**: galeria montada em passe-partout duplo com hachuras superior/inferior e quatro cantoneiras internas (`:not(.video-expanded)` preservando vídeo expandido), botão fechar em selo circular, placa editorial interna com quatro cantoneiras, botão curtir em selo dinâmico (sem rosa fixo), descrição com filete vertical duplo, seletor de sabores emoldurado, faixa de preço tipo ficha comercial com separador `rustic-rule.svg`, seletor de quantidade com contraste corrigido (`.m-qty-btn`) e CTA em botão letterpress.
