const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const originals = require('./gastronomy-originals.json');

const source = path.resolve(process.argv[2] || '');
const { optimize } = createRequire(path.join(source, 'package.json'))('svgo');
const front = path.resolve(__dirname, '..');
const constants = path.join(front, 'src/app/constants');
const catalogAssets = path.join(front, 'public/assets/catalog');
const output = path.join(front, 'public/assets/gastronomy/v1');
const outlinePack = path.join(source, 'food-icons-1.0.0');
const svgNamespace = 'http://www.w3.org/2000/svg';
const colors = {
  meals: ['#e5ac67', '#764835'], meat: ['#d48162', '#773c34'], snacks: ['#eeb86d', '#824537'],
  world: ['#df9e6d', '#743f50'], alcohol: ['#d89286', '#753d50'], drinks: ['#8fc9ad', '#305b51'],
  coffee: ['#dea570', '#774632'], desserts: ['#e9a4b4', '#87465c'], ice: ['#bca0d2', '#69457f'],
  healthy: ['#adc184', '#476344'], produce: ['#a6c183', '#4c6643'], seafood: ['#87bac8', '#3f6775'],
  universal: ['#f0be75', '#805134'],
};

function shape(svg) {
  const bounds = /\bviewBox="([^"]+)"/.exec(svg)[1].split(/\s+/).map(Number);
  const root = /^<svg\b([^>]*)>/.exec(svg)[1];
  const presentation = [...root.matchAll(/\b(fill|stroke(?:-width|-linecap|-linejoin)?)="([^"]*)"/g)]
    .map(([, key, value]) => ` ${key}="${value}"`).join('');
  return { bounds, body: svg.slice(root.length + 5, svg.lastIndexOf('</svg>')), presentation };
}

function vector({ bounds: [x, y, width, height], body, presentation = '' }) {
  const scale = 44 / Math.max(width, height);
  const dx = (48 - width * scale) / 2 - x * scale;
  const dy = (48 - height * scale) / 2 - y * scale;
  const svg = `<svg xmlns="${svgNamespace}" viewBox="0 0 48 48"><g transform="translate(${dx} ${dy}) scale(${scale})"${presentation}>${body}</g></svg>`;
  const result = optimize(svg, { floatPrecision: 2, multipass: true }).data;
  assert.match(result, /^<svg[^>]*viewBox="0 0 48 48"/);
  assert.doesNotMatch(result, /<\/?(?:script|style|foreignObject|image|a)\b|\son\w+\s*=|javascript:|data:|<\?/i);
  for (const [, href] of result.matchAll(/(?:href|src)="([^"]+)"/g)) assert.match(href, /^#[\w.-]+$/);
  return result + '\n';
}

function iconify(name, collection) {
  const raw = collection.icons[name];
  if (!raw) return null;
  return { bounds: [0, 0, raw.width ?? collection.width ?? 16, raw.height ?? collection.height ?? 16], body: raw.body };
}

function original(name, flat) {
  const [mainColor, main, accentColor, details] = originals[name];
  return {
    bounds: [0, 0, 48, 48],
    presentation: ` fill="none" stroke="${flat ? '#48312c' : 'currentColor'}" stroke-width="2.55" stroke-linecap="round" stroke-linejoin="round"`,
    body: `<path d="${main}" fill="${flat ? mainColor : 'none'}" fill-rule="evenodd"/>`
      + `<path d="${details}" fill="${flat ? accentColor : 'none'}" fill-rule="evenodd"/>`,
  };
}

function tonePack(art, group) {
  const mainPath = /<path\b[^>]*\bd="([^"]+)"/i.exec(art.body)?.[1].split(/(?<=z)\s*(?=m)/i)[0];
  if (!mainPath || !/z$/i.test(mainPath) || mainPath.length < 90) return null;
  const [base, ink] = colors[group];
  return {
    ...art,
    body: `<path d="${mainPath}" fill="${base}"/>${art.body.replace(/fill="[^"]*"/g, `fill="${ink}"`)}`,
  };
}

const libraries = Object.fromEntries(['iconito', 'fluent-emoji-flat', 'lucide'].map(name =>
  [name, require(path.join(source, name, 'package/icons.json'))]));
const metadata = require(path.join(constants, 'legacy-menu-icon-metadata.json'));
const legacyIds = new Set(metadata.icons.map(icon => icon.id));
const rows = fs.readFileSync(path.join(__dirname, 'gastronomy-concepts.txt'), 'utf8').trim().split(/\r?\n/);
const catalogue = new Map();
const skipped = [];
const missingFlat = [];
const stats = { reusedDrawings: 0, originals: 0, outlinePack: 0, lucide: 0, iconito: 0, fluentFlat: 0, adaptedFlat: 0 };
let group;
fs.mkdirSync(output, { recursive: true });
for (const line of rows) {
  if (!line || line.startsWith('#')) continue;
  if (line.startsWith('@')) {
    group = line.slice(1);
    assert.ok(colors[group], `Unknown collection: ${group}`);
    continue;
  }
  const [sourceType, key, label, terms, flatKey] = line.split('|');
  const id = key.replace(/^2d-(?:tabler-|lucide-|phosphor-)?/, '').replaceAll('_', '-');
  const aliases = [...new Set([key.replace(/^2d-(?:tabler-|lucide-|phosphor-)?/, '').replace(/[-_]/g, ' '),
    ...terms.split(';').map(term => term.trim()).filter(Boolean)])];
  if (catalogue.has(id)) {
    const entry = catalogue.get(id);
    assert.equal(entry.label, label, `Conflicting concept: ${id}`);
    if (!entry.collections.includes(group)) entry.collections.push(group);
    entry.aliases = [...new Set([...entry.aliases, ...aliases])];
    continue;
  }
  let art;
  if (sourceType === 'original') {
    art = original(key, false);
    stats.originals++;
  } else if (sourceType === 'existing') {
    if (legacyIds.has(key)) {
      art = shape(fs.readFileSync(path.join(catalogAssets, 'legacy-v1', key + '.svg'), 'utf8'));
      stats.reusedDrawings++;
    } else {
      art = iconify(key.replace(/^2d-lucide-/, ''), libraries.lucide);
      if (art) stats.lucide++;
    }
  } else {
    const file = path.join(outlinePack, 'icons', sourceType, 'svg', key + '.svg');
    if (fs.existsSync(file)) {
      art = shape(fs.readFileSync(file, 'utf8').trim());
      stats.outlinePack++;
    }
  }
  if (!art) {
    skipped.push(`${label} (${key})`);
    continue;
  }
  fs.writeFileSync(path.join(output, id + '-outline.svg'), vector(art));
  const [prefix, flatId] = flatKey.split(':');
  const foreignFlat = prefix === 'i' ? iconify(flatId, libraries.iconito)
    : prefix === 'f' ? iconify(flatId, libraries['fluent-emoji-flat']) : null;
  if (flatKey && !foreignFlat) missingFlat.push(label);
  const flat = sourceType === 'original' ? original(key, true) : foreignFlat ||
    (['dishes', 'beverages', 'ingredients', 'utensils'].includes(sourceType) ? tonePack(art, group) : null);
  if (flat) {
    fs.writeFileSync(path.join(output, id + '-flat.svg'), vector(flat));
    if (foreignFlat) stats[prefix === 'i' ? 'iconito' : 'fluentFlat']++;
    else if (sourceType !== 'original') stats.adaptedFlat++;
  }
  catalogue.set(id, { id, label, aliases, collections: [group], flat: !!flat });
}

const entries = [...catalogue.values()];
const registry = entries.map(({ id, flat }) => [id, flat ? 1 : 0]);
fs.writeFileSync(path.join(constants, 'gastronomy-icons.json'), JSON.stringify(entries) + '\n');
for (const destination of [constants, path.join(front, '../backend/src/constants')]) {
  fs.writeFileSync(path.join(destination, 'gastronomy-icon-registry.json'), JSON.stringify(registry) + '\n');
}
const sources = { 'Food Icon Pack Classic': {
  repository: 'https://github.com/michaelbollin/food-icons', version: 'v1.0.0',
  sha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(source, 'food.zip'))).digest('hex'),
  license: 'CC BY 4.0',
} };
for (const [name, license] of [['iconito', 'MIT'], ['fluent-emoji-flat', 'MIT'], ['lucide', 'ISC']]) {
  sources[name] = { version: require(path.join(source, name, 'package/package.json')).version, license };
}
fs.writeFileSync(path.join(output, 'sources.json'), JSON.stringify(sources, null, 2) + '\n');
fs.copyFileSync(path.join(outlinePack, 'LICENSE'), path.join(catalogAssets, 'licenses/food-icon-pack.txt'));
fs.copyFileSync(path.join(source, 'iconito-license.txt'), path.join(catalogAssets, 'licenses/iconito.txt'));
require('./gastronomy-gallery.cjs')(entries, path.join(output, '../galeria.html'));
console.log(JSON.stringify({ concepts: entries.length, flat: entries.filter(icon => icon.flat).length, stats, skipped, missingFlat }));
