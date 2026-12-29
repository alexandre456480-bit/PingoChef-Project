const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
const constants = path.join(root, 'src/app/constants');
const publicPath = path.join(root, 'public/assets/catalog/legacy-v1');
const modules = new Map();

function readModule(file) {
  if (file.endsWith('.json')) return JSON.parse(fs.readFileSync(file, 'utf8'));
  if (modules.has(file)) return modules.get(file).exports;
  const local = { exports: {} };
  modules.set(file, local);
  const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
  new Function('module', 'exports', 'require', source)(local, local.exports, specifier =>
    readModule(path.resolve(path.dirname(file), specifier.endsWith('.json') ? specifier : specifier + '.ts')));
  return local.exports;
}

const { ICON_CATALOG, ICON_GROUPS } = readModule(path.join(constants, 'icon-catalog.ts'));
fs.mkdirSync(publicPath, { recursive: true });
const metadata = ICON_CATALOG.map(({ svg, ...icon }) => {
  if (!/^(2d|3d)-[a-z0-9-]{1,60}$/.test(icon.id)) throw new Error(`Invalid legacy ID: ${icon.id}`);
  // Keep drawing geometry and colors intact. Standalone SVG requires the XML namespace.
  const artwork = svg.replace(/^<svg(?![^>]*\sxmlns=)/, '<svg xmlns="http://www.w3.org/2000/svg"');
  fs.writeFileSync(path.join(publicPath, icon.id + '.svg'), artwork);
  return icon;
});
fs.writeFileSync(path.join(constants, 'legacy-menu-icon-ids.json'), JSON.stringify(metadata.map(icon => icon.id)) + '\n');
fs.writeFileSync(path.join(constants, 'legacy-menu-icon-metadata.json'), JSON.stringify({ groups: ICON_GROUPS, icons: metadata }) + '\n');
console.log(`${metadata.length} legacy icons exported`);
