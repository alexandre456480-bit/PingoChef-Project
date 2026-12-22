import { SITE_ORIGIN } from './site';

export const PUBLIC_MENU_BASE_URL = `${SITE_ORIGIN}/m`;
export const PUBLIC_MENU_PATH_LABEL = `${new URL(PUBLIC_MENU_BASE_URL).host}/m/`;

export function buildPublicMenuUrl(slug: string): string {
  return `${PUBLIC_MENU_BASE_URL}/${encodeURIComponent(slug)}`;
}
