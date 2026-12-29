# Biblioteca de ícones gastronômicos

A biblioteca reúne **365 conceitos** em 12 coleções, com **365 contornos**, **352 variantes coloridas** e **463 ícones clássicos preservados**. A galeria em `/assets/gastronomy/galeria.html` compara os desenhos a 36 e 18 px e inclui os créditos. No painel, ela fica em **Galeria e créditos**, dentro do seletor.

## Editor

- **Menu → Categoria → Escolher ícone** e **Design → Ícones da Página Inicial** usam o mesmo seletor, carregado na primeira abertura. No celular, abre na parte inferior, com filtros horizontais, quatro colunas e ações fixas. No computador, as coleções ocupam a coluna lateral.
- A busca roda localmente e usa nomes, coleções e sinônimos em português e inglês. Ignora acentos, normaliza plurais comuns, prioriza correspondências exatas e tenta corrigir um erro simples em termos únicos. O nome da categoria ou seção orienta as sugestões.
- A troca de **Contorno** para **Colorido** mantém a pesquisa, a coleção e o conceito selecionado quando há uma variante correspondente. O seletor avisa quando só existe contorno. **Clássicos** mantém as opções 2D, 3D e Pixel. A página inicial também preserva emojis e a opção **Padrão**.
- **Aplicar ícone** atualiza o formulário e a prévia da seleção. A categoria continua usando **Salvar Categoria**, e a página inicial usa **Salvar Alterações**. A versão pública segue o fluxo de publicação existente.
- O modelo atual de subcategoria possui nome, categoria e ordem. O seletor fica disponível nos contextos que já armazenam e exibem ícones.

## Dados e renderização

| Área | Implementação |
| --- | --- |
| Catálogo e busca | `gastronomy-icons.json`, `legacy-menu-icon-metadata.json` e `icon-library-search.ts` no pacote sob demanda de `IconLibraryComponent`. |
| Persistência | IDs como `2d-gastro-outline-pizza` e `2d-gastro-flat-pizza` preenchem os campos de categoria e de ícones de Início já existentes. O snapshot guarda apenas a referência. |
| Renderização | `MenuSymbolComponent` usa máscara com `currentColor` para contornos e imagem para os coloridos. Os containers dos temas e estilos continuam controlando as dimensões. |
| Clássicos | Exportados como vetores locais com geometria, cores e IDs originais. `LegacyMenuArtworkService` busca cada arte usada uma vez por sessão da SPA e valida o XML antes da inserção. IDs internos de gradientes recebem prefixo para evitar colisões entre instâncias. |
| Segurança | O backend verifica novas referências contra a mesma lista publicada no frontend. O frontend resolve apenas IDs conhecidos em diretórios fixos. A validação de SVG legado limita elementos e referências locais. Vetores gastronômicos são servidos estaticamente. |
| Cache | SVGs em diretórios versionados têm cache imutável na Vercel. O service worker não inclui o diretório no pré-carregamento. Não há consulta ao banco por ícone. |

Para publicação da aplicação, distribua os assets e a validação da API junto com o frontend. Mudanças de arte em produção exigem uma nova versão do diretório e atualização da referência do resolvedor.

## Fontes e manutenção

O arquivo `frontend/scripts/gastronomy-concepts.txt` relaciona conceito, desenho, coleção, aliases e variante. Os desenhos próprios ficam em `gastronomy-originals.json`. O gerador centraliza os vetores em caixas de 48 × 48 px e cria a galeria, os metadados e os registros de IDs. Os créditos, versões e licenças acompanham os assets. [Food Icon Pack Classic, CC BY 4.0](https://github.com/michaelbollin/food-icons/tree/v1.0.0), [Iconito, MIT](https://github.com/iconi-to/free-food/blob/main/LICENSE), [Microsoft Fluent Emoji, MIT](https://github.com/microsoft/fluentui-emoji/blob/main/LICENSE).

1. Reaproveite o ID semântico em todas as coleções pertinentes. Use novos IDs só para conceitos distintos.
2. Adicione o vetor com sua licença e confira contorno, cor e legibilidade a 18 px. Mantenha a cor sob controle do tema na variante de contorno.
3. Para regenerar, prepare uma pasta com SVGO 4.0.0, o arquivo `food.zip` do Food Icon Pack v1.0.0 extraído em `food-icons-1.0.0`, `iconito-license.txt` e as pastas `iconito`, `fluent-emoji-flat` e `lucide` com os pacotes Iconify extraídos em `package/`. Use as versões de `public/assets/gastronomy/v1/sources.json`.
4. Execute `node frontend/scripts/export-legacy-menu-icons.cjs`, `node frontend/scripts/build-gastronomy-icons.cjs <pasta-das-fontes>` e `node frontend/scripts/check-icon-assets.mjs`. Versione os resultados junto ao código. A aplicação não depende dessas ferramentas nem das fontes externas em tempo de execução.

## Medições locais

Builds de produção do HEAD `fe20728` e da implementação, com as mesmas dependências. O JavaScript soma os arquivos únicos da entrada do app, da rota pública e do renderizador do cardápio, seguindo seus imports estáticos. A coluna gzip foi calculada por arquivo.

| Métrica | Antes | Depois | Variação |
| --- | ---: | ---: | ---: |
| JavaScript público bruto | 1.660.111 B | 1.422.789 B | −237.322 B |
| JavaScript público gzip | 315.024 B | 265.065 B | −49.959 B |
| CSS global | 29.731 B | 29.731 B | 0 B |

O manifesto do build mostra ambos os catálogos de metadados no pacote administrativo sob demanda. A validação estática cobre unicidade, correspondência de IDs entre frontend e backend, presença dos SVGs, caixa de 48 px e referências indevidas. O maior contorno pesa 3.549 B e o maior colorido 8.302 B. Dos 717 arquivos, 101 contornos e 24 coloridos excederam as referências de 2 e 5 KiB, respectivamente. Eles carregam individualmente.

## Validação

Os builds de produção e a verificação TypeScript da API passaram. Os 16 cenários de Chromium desktop e mobile passaram entre a execução principal e a revalidação de dois testes mobile, após ajustar a asserção para conferir o salvamento pela API simulada. Os cenários cobriram busca, sugestões, filtros, variantes, clássicos, emojis, cancelamento, remoção, persistência e os SVGs solicitados pelo cardápio público. As larguras verificadas incluíram 320, 360, 390, 414 e 430 px.

Ficam pendentes a medição de LCP, INP e CLS de campo, a cronometragem de abertura e busca, o teclado de aparelhos físicos e a inspeção visual de todas as combinações de tema e estilo.
