export const DEFAULT_TEMPLATE_KEY = 'default';
export const MENU_LAYOUT_KEYS = ['default', 'arched-cover', 'brand-hero', 'immersive-cover', 'signature-cover', 'product-gallery', 'compact-menu'] as const;
export type MenuLayoutKey = typeof MENU_LAYOUT_KEYS[number];
const LEGACY_MENU_LAYOUTS = {
  classic: 'default', compact: 'default', editorial: 'brand-hero', showcase: 'immersive-cover', bento: 'immersive-cover',
} as const satisfies Record<string, MenuLayoutKey>;
export const ACCEPTED_MENU_LAYOUT_KEYS = [...MENU_LAYOUT_KEYS, ...Object.keys(LEGACY_MENU_LAYOUTS) as (keyof typeof LEGACY_MENU_LAYOUTS)[]] as const;
export function normalizeMenuLayoutKey(value: unknown): MenuLayoutKey | undefined {
  if (typeof value !== 'string') return undefined;
  if (Object.hasOwn(LEGACY_MENU_LAYOUTS, value)) return LEGACY_MENU_LAYOUTS[value as keyof typeof LEGACY_MENU_LAYOUTS];
  return MENU_LAYOUT_KEYS.find(key => key === value);
}
export const TEMPLATE_KEYS_WITH_LAYOUTS = [DEFAULT_TEMPLATE_KEY, 'pixel', 'retro-diner', 'circuit-tech', 'soft-wave', 'japanese-izakaya', 'tropical-bamboo', 'mexican-fiesta', 'rounded-showcase', 'liquid-glass', 'sweet-boutique', 'royal-palace', 'nordic-tavern', 'claymorphism', 'luxurious', 'natural-organic', 'rustic-craft'] as const;
export const supportsMenuLayouts = (key: unknown): boolean =>
  (TEMPLATE_KEYS_WITH_LAYOUTS as readonly unknown[]).includes(key);
export const THEMATIC_TEMPLATE_KEYS = ['pixel', 'retro-diner', 'circuit-tech', 'soft-wave', 'nordic-tavern',
  'japanese-izakaya', 'tropical-bamboo', 'mexican-fiesta', 'sweet-boutique', 'royal-palace', 'claymorphism', 'luxurious', 'natural-organic', 'rustic-craft'] as const;
export const isThematicTemplate = (key: unknown): boolean => (THEMATIC_TEMPLATE_KEYS as readonly unknown[]).includes(key);
// Keep in sync with public.menu_template_is_free and CommercialService.canPublishTemplate.
const FREE_TEMPLATE_KEYS: ReadonlySet<string> = new Set([...MENU_LAYOUT_KEYS, 'rounded-showcase', 'liquid-glass']);
export const templateRequiresPaidPlan = (key: unknown): boolean => !FREE_TEMPLATE_KEYS.has(normalizeTemplateKey(key));

// Accept cached clients during rollout, but never persist removed templates again.
export const ACCEPTED_TEMPLATE_KEYS = [DEFAULT_TEMPLATE_KEY, 'centered-cover', 'arched-cover', 'brand-hero', 'signature-cover', 'pixel', 'retro-diner', 'circuit-tech', 'soft-wave', 'immersive-cover', 'nordic-tavern', 'japanese-izakaya', 'tropical-bamboo', 'mexican-fiesta', 'editorial-menu', 'product-gallery', 'compact-menu', 'sweet-boutique', 'royal-palace', 'liquid-glass', 'rounded-showcase', 'soft-showcase', 'double-showcase', 'claymorphism', 'luxurious', 'natural-organic', 'rustic-craft', 'minimal', 'modern', 'premium', 'dark',
  'showcase', 'brand-cover', 'editorial-arc', 'curve-panels', 'neon-arcade'] as const;

export function normalizeTemplateKey(key: unknown): 'default' | 'centered-cover' | 'arched-cover' | 'brand-hero' | 'signature-cover' | 'pixel' | 'retro-diner' | 'circuit-tech' | 'soft-wave' | 'immersive-cover' | 'nordic-tavern' | 'japanese-izakaya' | 'tropical-bamboo' | 'mexican-fiesta' | 'editorial-menu' | 'product-gallery' | 'compact-menu' | 'sweet-boutique' | 'royal-palace' | 'liquid-glass' | 'rounded-showcase' | 'soft-showcase' | 'double-showcase' | 'claymorphism' | 'luxurious' | 'natural-organic' | 'rustic-craft' {
  return key === 'centered-cover' || key === 'arched-cover' || key === 'brand-hero' || key === 'signature-cover' || key === 'pixel' || key === 'retro-diner' || key === 'circuit-tech' || key === 'soft-wave' || key === 'immersive-cover' || key === 'nordic-tavern' || key === 'japanese-izakaya' || key === 'tropical-bamboo' || key === 'mexican-fiesta' || key === 'editorial-menu' || key === 'product-gallery' || key === 'compact-menu' || key === 'sweet-boutique' || key === 'royal-palace' || key === 'liquid-glass' || key === 'rounded-showcase' || key === 'soft-showcase' || key === 'double-showcase' || key === 'claymorphism' || key === 'luxurious' || key === 'natural-organic' || key === 'rustic-craft' ? key : DEFAULT_TEMPLATE_KEY;
}

export function withoutTemplateVariant(config: Record<string, unknown> = {}): Record<string, unknown> {
  const { template_variant: _removed, ...personalization } = config;
  return personalization;
}

export function withoutTemplateBlocks<T extends { type: string }>(blocks: T[]): T[] {
  return blocks.filter(block => block.type !== 'template_variant');
}
