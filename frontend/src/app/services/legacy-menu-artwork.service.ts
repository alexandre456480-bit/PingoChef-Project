import { HttpClient } from '@angular/common/http';
import { DOCUMENT } from '@angular/common';
import { inject, Injectable, Signal, signal, WritableSignal } from '@angular/core';
import { legacyIconId } from '../constants/menu-icon-reference';

const allowedTags = new Set(['svg', 'defs', 'path', 'circle', 'ellipse', 'line', 'image', 'polygon',
  'rect', 'linearGradient', 'radialGradient', 'stop', 'filter', 'feDropShadow']);
const localRaster = /^\/assets\/catalog\/fluent-[a-z0-9-]+\.png$/;

@Injectable({ providedIn: 'root' })
export class LegacyMenuArtworkService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private readonly cache = new Map<string, WritableSignal<string | null | undefined>>();

  artwork(key: string): Signal<string | null | undefined> | undefined {
    const id = legacyIconId(key);
    if (!id) return undefined;
    const cached = this.cache.get(id);
    if (cached) return cached;

    const artwork = signal<string | null | undefined>(undefined);
    this.cache.set(id, artwork);
    this.http.get(`/assets/catalog/legacy-v1/${id}.svg`, { responseType: 'text' }).subscribe({
      next: source => artwork.set(this.valid(source) ? source : null),
      error: () => artwork.set(null),
    });
    return artwork;
  }

  private valid(source: string): boolean {
    const Parser = this.document.defaultView?.DOMParser;
    if (!Parser || !source.startsWith('<svg') || /<!(?!--)|<\?/i.test(source)) return false;
    const parsed = new Parser().parseFromString(source, 'image/svg+xml');
    return parsed.documentElement.localName === 'svg'
      && Array.from(parsed.querySelectorAll('*')).every(node =>
        node.namespaceURI === 'http://www.w3.org/2000/svg' && allowedTags.has(node.localName)
        && Array.from(node.attributes).every(({ name, value }) =>
          !/^on|^src$|^style$/i.test(name)
          && (name !== 'href' && name !== 'xlink:href' || localRaster.test(value))
          && !/javascript:|data:|@import|url\(\s*[^#]/i.test(value)));
  }
}
