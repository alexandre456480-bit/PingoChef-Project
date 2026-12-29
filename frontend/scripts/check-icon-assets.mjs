import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const root = resolve(import.meta.dirname, '..');
const icons = JSON.parse(readFileSync(resolve(root, 'src/app/constants/icon-catalog-extra.json'), 'utf8'));
const sources = JSON.parse(readFileSync(resolve(root, 'public/assets/catalog/sources.json'), 'utf8'));
assert.equal(new Set(icons.map(icon => icon.id)).size, icons.length, 'Duplicate icon identifier');
let rasterBytes = 0, rasters = 0;
for (const icon of icons) {
  assert.match(icon.id, /^(2d|3d)-[a-z0-9-]{1,60}$/);
  assert.ok(icon.name && icon.group && icon.tags.length);
  assert.match(sources[icon.source]?.commit || '', /^[a-f0-9]{40}$/, 'Unpinned upstream source');
  assert.doesNotMatch(icon.svg, /<script|<foreignObject|\son\w+\s*=|javascript:|https?:/i);
  for (const [, url] of icon.svg.matchAll(/(?:href|src)="([^"]+)"/g)) {
    assert.match(url, /^\/assets\/catalog\/fluent-[a-z0-9-]+\.png$/);
    const png = readFileSync(resolve(root, 'public', url.slice(1)));
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16), 256); assert.equal(png.readUInt32BE(20), 256);
    rasters++; rasterBytes += png.length;
  }
}
for (const library of ['lucide', 'tabler', 'phosphor', 'fluent-emoji'])
  assert.ok(readFileSync(resolve(root, `public/assets/catalog/licenses/${library}.txt`), 'utf8').includes('Copyright'));
console.log(JSON.stringify({ icons: icons.length, twoD: icons.filter(icon => icon.type === '2d').length,
  threeD: icons.filter(icon => icon.type === '3d').length, localRasters: rasters, rasterBytes }));

const readJson = path => JSON.parse(readFileSync(resolve(root, path), 'utf8'));
const concepts = readJson('src/app/constants/gastronomy-icons.json');
const registry = readJson('src/app/constants/gastronomy-icon-registry.json');
const legacyIds = readJson('src/app/constants/legacy-menu-icon-ids.json');
const legacyMeta = readJson('src/app/constants/legacy-menu-icon-metadata.json');
assert.deepEqual(registry, readJson('../backend/src/constants/gastronomy-icon-registry.json'));
assert.deepEqual(registry, concepts.map(({ id, flat }) => [id, flat ? 1 : 0]));
assert.equal(new Set(registry.map(([id]) => id)).size, registry.length);
assert.equal(new Set(legacyIds).size, legacyIds.length);
assert.deepEqual(legacyMeta.icons.map(icon => icon.id), legacyIds);
assert.ok(concepts.length >= 310);
assert.doesNotMatch(JSON.stringify(legacyMeta), /<svg/i, 'Legacy picker metadata must not contain artwork');

const gastronomyDir = resolve(root, 'public/assets/gastronomy/v1');
const expected = { outline: [], flat: [] };
const measures = { outline: { bytes: 0, gzipBytes: 0, overBudget: 0, maxBytes: 0 },
  flat: { bytes: 0, gzipBytes: 0, overBudget: 0, maxBytes: 0 } };
for (const { id, flat, label, aliases, collections } of concepts) {
  assert.match(id, /^[a-z0-9-]{1,42}$/);
  assert.ok(label && aliases.length && collections.length);
  for (const style of flat ? ['outline', 'flat'] : ['outline']) {
    const file = `${id}-${style}.svg`;
    expected[style].push(file);
    const asset = readFileSync(resolve(gastronomyDir, file));
    const markup = asset.toString();
    assert.match(markup, /^<svg[^>]*viewBox="0 0 48 48"/);
    assert.doesNotMatch(markup, /<!|<\?|<(?:foreignObject|script|style|image|a)\b|\son\w+\s*=|javascript:|data:|url\(\s*[^#]/i);
    for (const [, href] of markup.matchAll(/(?:href|src)="([^"]+)"/g)) assert.match(href, /^#[\w.-]+$/);
    if (style === 'flat') assert.doesNotMatch(markup, /currentcolor/i);
    const stats = measures[style];
    stats.bytes += asset.length;
    stats.gzipBytes += gzipSync(asset).length;
    stats.maxBytes = Math.max(stats.maxBytes, asset.length);
    stats.overBudget += Number(asset.length > (style === 'outline' ? 2048 : 5120));
  }
}
assert.deepEqual(readdirSync(gastronomyDir).filter(file => file.endsWith('.svg')).sort(),
  [...expected.outline, ...expected.flat].sort());

const legacyDir = resolve(root, 'public/assets/catalog/legacy-v1');
assert.deepEqual(readdirSync(legacyDir).sort(), legacyIds.map(id => id + '.svg').sort());
for (const id of legacyIds) {
  assert.match(id, /^(2d|3d)-[a-z0-9-]{1,60}$/);
  const markup = readFileSync(resolve(legacyDir, id + '.svg'), 'utf8');
  assert.match(markup, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.doesNotMatch(markup, /<!(?!--)|<\?|<(?:foreignObject|script|style|a)\b|\son\w+\s*=|javascript:|data:/i);
  for (const [, href] of markup.matchAll(/(?:href|src)="([^"]+)"/g)) assert.match(href, /^\/assets\/catalog\/fluent-[a-z0-9-]+\.png$/);
}
console.log(JSON.stringify({ concepts: concepts.length, variants: { outline: expected.outline.length, flat: expected.flat.length },
  legacy: legacyIds.length, measures }));
