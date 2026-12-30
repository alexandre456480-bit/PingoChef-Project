# Natural Organic

O tema fica em **Design → Template → Temas**. Ele segue a regra atual de planos. No Free, aparece na prévia. A publicação requer um plano pago.

## Arquitetura e acabamento

O catálogo do editor registra `natural-organic` como tema visual. O renderizador recebe o tema em `data-menu-theme` e usa o estilo selecionado para determinar a estrutura. A folha do tema aplica acabamentos ao Início, às categorias, às subcategorias, aos avisos, aos controles, ao detalhe do item, ao carrinho e ao rodapé. Promoções, Mais Curtidos, Mais Vendidos, Combos e Pratos do Chefe recebem variações nos títulos, nas molduras e nos frisos.

Os tokens `--natural-ink`, `--natural-fiber` e `--natural-accent` combinam as cores do estabelecimento. Cinco SVGs locais desenham ramos, folhas, curvas e um recorte ondulado. Máscaras CSS dão a eles as cores da paleta. O fundo do cardápio usa a cor do estabelecimento, com dois pequenos traços nas margens que ficam no lugar durante a rolagem. Categorias, subcategorias e cards de produtos recebem frisos e cantos gravados. A ficha do produto usa o recorte ondulado na base da foto, um ramo na transição e frisos no título e no preço.

| Estilo | Acabamento |
| --- | --- |
| Padrão | Duplo contorno na capa, ramos em cantos opostos e traço junto à logo. |
| Capa em Arco | Dois traços internos acompanham a curva existente, com folhas nas extremidades. |
| Marca na Capa | Ornamentos à direita da fotografia, com o degradê e a área da marca preservados. |
| Imersão | Ramos assimétricos nas laterais da capa e linha fluida acima da navegação. |
| Capa Assinatura | Dois traços finos acompanham o recorte côncavo, com ramos nas extremidades. |
| Vitrine | Faixa linear na base da capa e frisos discretos na grade de duas colunas. |
| Essencial | Moldura fina, ramo compacto e acabamento leve em torno das fotos circulares. |

## Arquivos

- Catálogo e editor em `frontend/src/app/constants/menu-templates.ts`, `template-collections.ts` e `frontend/src/app/pages/dashboard/sections/design-editor/design-editor.component.ts`.
- Renderização e ornamentos em `frontend/src/app/components/public-menu-view/public-menu-view.component.ts`, `public-menu-natural-organic-theme.css` e `frontend/public/menu-ornaments/`.
- Registro e persistência em `backend/src/constants/menu-template.ts` e na migration `supabase/migrations/20261229020000_add_natural_organic_template.sql`. O manifesto também passou a registrar a migration anterior do Luxuoso, que existia sem checksum cadastrado.
- Testes em `frontend/e2e/natural-organic-theme.spec.ts`, `frontend/e2e/template-preview.spec.ts`, `frontend/src/app/services/design.service.spec.ts` e `backend/src/__tests__/design-settings.test.ts`.

## Verificação local

- Chromium com 14 cenários da revisão do cardápio. Inclui os sete estilos no Início e na Categoria, 320–430 px no perfil móvel, tablet de 768 px e desktop de 1280 px. A comparação com o tema neutro conferiu dimensões, número de elementos, cores de fundo e texto, aplicação das famílias tipográficas, foto ausente, subcategorias, ficha do produto e troca de tema. Os testes anteriores do editor cobriram prévia, gravação e reabertura com API simulada.
- Backend com 103 testes aprovados e 90 migrations verificadas. A migration foi validada no repositório e ainda precisa ser aplicada no ambiente de publicação.
- Build de produção aprovado, com avisos de tamanho em folhas do cardápio e do editor. Na execução unitária do frontend, 46 testes passaram, incluindo a cortina com e sem movimento reduzido. O teste da paleta existente Midnight Ruby reportou contraste de 4,47:1 para um mínimo de 4,5:1.
- O CSS compilado soma cerca de 16,7 kB brutos e os SVGs somam 2.352 bytes brutos. Na medição da primeira versão, em uma categoria de 120 produtos, os dois temas renderizaram 2.590 elementos. No Chromium com perfil Pixel 7, cache frio e cinco execuções alternadas por tema, a mediana entre selecionar a categoria e o segundo quadro foi de 205 ms no neutro e 203 ms na primeira versão do Natural Organic. Web Vitals de produção e Safari em aparelho físico seguem sem aferição.
- [Capturas locais](../frontend/tmp/natural-organic-capturas.zip) com Início, Categoria e ficha de produto dos sete estilos em duas paletas e combinações de fontes. Os testes usaram dados simulados e bloquearam as requisições externas de fontes. A comparação tipográfica verifica a família configurada.
