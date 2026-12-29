import legacyIds from './legacy-menu-icon-ids.json';
import glyphs from './gastronomy-icon-registry.json';
import { emojiIcon } from './emoji-catalog';

const legacy = new Set(legacyIds);
const variants = new Map<string, boolean>(glyphs.map(([id, flat]) => [String(id), flat === 1]));

export function gastronomyIconId(concept: string, style: 'outline' | 'flat'): string {
  return `2d-gastro-${style}-${concept}`;
}

export function gastronomyArtwork(key: string) {
  const match = /^2d-gastro-(outline|flat)-([a-z0-9-]+)$/.exec(key);
  if (!match) return null;
  const [, style, id] = match;
  if (!variants.has(id) || (style === 'flat' && !variants.get(id))) return null;
  return { style, url: `/assets/gastronomy/v1/${id}-${style}.svg` };
}

export function legacyIconId(key: string): string | undefined {
  return [key, `2d-${key}`, `3d-${key}`].find(id => legacy.has(id));
}

export function hasMenuIcon(key?: string | null): boolean {
  return !!key && (!!gastronomyArtwork(key) || !!legacyIconId(key) || !!emojiIcon(key));
}
