import definitions from '../../constants/gastronomy-icons.json';
import classic from '../../constants/legacy-menu-icon-metadata.json';
import { gastronomyIconId } from '../../constants/menu-icon-reference';

export const collections = [
  ['meals', 'Refeições'], ['meat', 'Carnes'], ['snacks', 'Lanches'],
  ['world', 'Internacional'], ['alcohol', 'Bebidas alcoólicas'], ['drinks', 'Bebidas'],
  ['coffee', 'Cafeteria e padaria'], ['desserts', 'Doces'], ['ice', 'Sorvetes e açaí'],
  ['healthy', 'Saudáveis'], ['produce', 'Frutas e vegetais'], ['universal', 'Universais'],
] as const;

export type LibraryStyle = 'outline' | 'flat' | 'classic';
export interface IconOption {
  id: string;
  label: string;
  collections: string[];
  aliases: string[];
  type: '2d' | '3d';
  concept?: string;
}

const related: Readonly<Record<string, string[]>> = {
  avocado: ['world', 'healthy'], shrimp: ['world', 'healthy'],
  chicken: ['healthy'], 'cheese-bread': ['world'], 'rice': ['world'],
  tacos: ['world'], churros: ['world'], burrito: ['world'],
  'potato': ['meals'], 'almonds': ['produce'], 'peanuts': ['produce', 'alcohol'],
  'yerba-mate': ['drinks'],
};
const collectionLabel = new Map<string, string>(collections);
const concepts = new Map(definitions.map(item => [item.id, item]));

export function libraryVariant(concept: string, style: 'outline' | 'flat'): string | undefined {
  const item = concepts.get(concept);
  return item && (style === 'outline' || item.flat) ? gastronomyIconId(concept, style) : undefined;
}

export function normalizeIconQuery(text: string): string {
  return text.normalize('NFD').toLowerCase().replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

function words(text: string): string[] {
  return normalizeIconQuery(text).split(' ').filter(Boolean).map(word =>
    word.length > 4 ? word.replace(/oes$/, 'ao').replace(/ais$/, 'al').replace(/eis$/, 'el')
      .replace(/(r|z)es$/, '$1').replace(/s$/, '') : word);
}

const salient = new Set(['burger', 'pizza', 'hamburger', 'sushi', 'acai', 'cafe', 'bolo', 'churrasco']);
const filler = new Set(['e', 'de', 'do', 'da', 'com', 'dos', 'das', 'para', 'mais', 'especial', 'artesanal']);
const priority = new Set(['hamburger', 'pizza', 'sushi', 'steak-beef', 'chicken', 'black-coffee', 'beer', 'cake',
  'ice-cream', 'acai-bowl', 'caesar-salad', 'shrimp', 'tacos', 'bread', 'percent']);

function withinOne(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length < b.length) [a, b] = [b, a];
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length === b.length && a[i] === b[j + 1] && a[i + 1] === b[j]) { i += 2; j += 2; continue; }
    i++;
    if (a.length === b.length) j++;
  }
  return edits + (a.length - i) <= 1;
}

function buildIndex(options: IconOption[]) {
  return options.map(option => ({
    option,
    name: normalizeIconQuery(option.label),
    aliases: option.aliases.map(normalizeIconQuery),
    nameWords: words(option.label),
    aliasWords: [...new Set(option.aliases.flatMap(words))],
    groupWords: [...new Set(option.collections.flatMap(key => words(collectionLabel.get(key) ?? key)))],
  }));
}

function makeOptions(style: 'outline' | 'flat'): IconOption[] {
  return [...definitions].sort((a, b) => Number(priority.has(b.id)) - Number(priority.has(a.id)))
    .flatMap(item => {
      const id = libraryVariant(item.id, style);
      return id ? [{
        id, label: item.label, type: '2d' as const, concept: item.id, aliases: item.aliases,
        collections: [...new Set([...item.collections.map(key => key === 'seafood' ? 'meals' : key), ...(related[item.id] ?? [])])],
      }] : [];
    });
}

const indexes = {
  outline: buildIndex(makeOptions('outline')),
  flat: buildIndex(makeOptions('flat')),
  classic: buildIndex(classic.icons.map(icon => ({
    id: icon.id, label: icon.name, type: icon.type === '3d' ? '3d' : '2d', collections: [icon.group],
    aliases: [...icon.tags, icon.group],
  }))),
};
export const classicGroups = classic.groups;
const optionsById = new Map(Object.values(indexes).flatMap(rows => rows.map(({ option }) => [option.id, option] as const)));

export function iconOption(key?: string | null) {
  return key ? optionsById.get(key) : undefined;
}

export function searchIcons(style: LibraryStyle, collection: string, query: string, recommend = false): IconOption[] {
  const text = normalizeIconQuery(query);
  const tokens = words(query).filter(token => !filler.has(token));
  const rows = indexes[style].filter(({ option }) => collection === 'all' || option.collections.includes(collection));
  if (!tokens.length) return recommend ? [] : rows.map(({ option }) => option);

  const direct = rows.flatMap(row => {
    if (recommend && /(?:^| )sem (?:gluten|leite|lactose|pao|carne|acucar)(?: |$)/.test(row.name)) return [];
    if (row.name === text) return [{ option: row.option, score: 1200 }];
    if (row.aliases.includes(text)) return [{ option: row.option, score: 1000 }];
    const matches = tokens.map(token => row.nameWords.includes(token) ? 60
      : row.nameWords.some(word => word.startsWith(token)) ? 45
      : row.aliasWords.includes(token) ? 34
      : row.aliasWords.some(word => word.startsWith(token)) ? 24
      : row.groupWords.some(word => word.startsWith(token)) ? 12 : 0);
    if (recommend ? !matches.some(score => score >= 24) : matches.some(score => score === 0)) return [];
    const relevance = matches.reduce<number>((sum, score, i) => sum + score * (salient.has(tokens[i]) ? 2 : 1), 0);
    return [{ option: row.option, score: relevance + (row.name.startsWith(text) ? 180 : 0) }];
  }).sort((a, b) => b.score - a.score).map(({ option }) => option);
  if (direct.length || recommend || tokens.length !== 1 || tokens[0].length < 5) return direct;
  return rows.filter(row => [...row.nameWords, ...row.aliasWords].some(word => withinOne(word, tokens[0])))
    .map(({ option }) => option);
}
