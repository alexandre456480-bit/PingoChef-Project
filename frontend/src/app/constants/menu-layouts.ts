import { resolveMenuTemplate, type TemplateConfig } from './menu-templates';

const LAYOUTS = [
  { key: 'default', description: 'Capa panorâmica, logo abaixo e cards horizontais.' },
  { key: 'arched-cover', description: 'Capa curva, logo centralizada e categorias em pílulas.' },
  { key: 'brand-hero', description: 'Marca dentro da capa e foto ampla ao lado do produto.' },
  { key: 'immersive-cover', description: 'Capa quadrada, logo sobre a imagem e fotos acima dos produtos.' },
  { key: 'signature-cover', description: 'Capa com recorte côncavo, logo centralizada e cards horizontais amplos.' },
  { key: 'product-gallery', description: 'Capa ampla, logo centralizada e produtos em duas colunas, com fotos no topo.' },
  { key: 'compact-menu', description: 'Capa panorâmica, identidade compacta e lista de produtos com fotos circulares.' },
] as const;

export type MenuLayoutKey = typeof LAYOUTS[number]['key'];

const LEGACY_LAYOUTS: Readonly<Record<string, MenuLayoutKey>> = {
  classic: 'default',
  compact: 'default',
  editorial: 'brand-hero',
  showcase: 'immersive-cover',
  bento: 'immersive-cover',
};

export const MENU_LAYOUTS = LAYOUTS.map(layout => ({
  ...resolveMenuTemplate({ templateKey: layout.key }),
  ...layout,
}));

export function resolveMenuLayout(theme: TemplateConfig, value: unknown) {
  if (!theme.supportsLayouts || typeof value !== 'string') return undefined;
  const key = Object.hasOwn(LEGACY_LAYOUTS, value) ? LEGACY_LAYOUTS[value] : value;
  return MENU_LAYOUTS.find(layout => layout.key === key);
}
