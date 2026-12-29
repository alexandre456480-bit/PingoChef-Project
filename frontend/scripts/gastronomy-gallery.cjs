const { writeFileSync } = require('node:fs');

const collections = {
  meals: 'Refeições', meat: 'Carnes', snacks: 'Lanches', world: 'Internacional', alcohol: 'Bebidas alcoólicas',
  drinks: 'Bebidas', coffee: 'Cafeteria e padaria', desserts: 'Doces', ice: 'Sorvetes e açaí',
  healthy: 'Saudáveis', produce: 'Frutas e vegetais', universal: 'Universais',
};
const escapeHtml = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

module.exports = function writeGallery(entries, output) {
  const img = (id, variant, size) => `<img src="v1/${id}-${variant}.svg" loading="lazy" decoding="async" width="${size}" height="${size}" alt="">`;
  const pair = (id, variant) => img(id, variant, 36) + img(id, variant, 18);
  const groups = Object.entries(collections).map(([key, label]) => {
    const group = entries.filter(item => item.collections.includes(key) || key === 'meals' && item.collections.includes('seafood'));
    const tiles = group.map(({ id, label, flat }) => `<li><strong>${escapeHtml(label)}</strong><div class="pair">
      <span>Contorno<span class="art">${pair(id, 'outline')}</span></span>
      <span>Colorido<span class="art">${flat ? pair(id, 'flat') : '—'}</span></span>
      </div></li>`);
    return `<details><summary>${label} (${group.length})</summary><ul>${tiles.join('\n')}</ul></details>`;
  });

  writeFileSync(output, `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Galeria de ícones | PingoChef</title><link rel="stylesheet" href="galeria.css">
</head><body><main><h1>Biblioteca gastronômica</h1>
<p>${entries.length} conceitos · Compare as variantes a 36 e 18 pixels.</p>
${groups.join('\n')}
<footer><h2>Créditos e licenças</h2>
<p>Food Icon Pack Classic, de <a href="https://github.com/michaelbollin/food-icons/tree/v1.0.0">Michael Bollin</a>,
<a href="../catalog/licenses/food-icon-pack.txt">CC BY 4.0</a>. Vetores redimensionados e parte deles adaptados para cor.</p>
<p><a href="https://github.com/iconi-to/free-food">Iconito</a> e
<a href="https://github.com/microsoft/fluentui-emoji">Microsoft Fluent Emoji</a>,
<a href="../catalog/licenses/iconito.txt">MIT (Iconito)</a> e <a href="../catalog/licenses/fluent-emoji.txt">MIT (Microsoft)</a>.
Vetores redimensionados e otimizados.</p>
<p>Contornos de <a href="../catalog/licenses/lucide.txt">Lucide (ISC)</a>,
<a href="../catalog/licenses/tabler.txt">Tabler (MIT)</a> e
<a href="../catalog/licenses/phosphor.txt">Phosphor (MIT)</a>, além de desenhos originais do PingoChef.</p>
<p><a href="v1/sources.json">Versões das fontes</a></p></footer></main></body></html>\n`);
};
