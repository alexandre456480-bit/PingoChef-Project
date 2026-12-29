import { Component, computed, inject, input, signal } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { gastronomyArtwork } from '../../constants/menu-icon-reference';
import { emojiIcon } from '../../constants/emoji-catalog';
import { LegacyMenuArtworkService } from '../../services/legacy-menu-artwork.service';

let instance = 0;

@Component({
  selector: 'app-menu-symbol',
  template: `
    @if (vector(); as asset) {
      @if (asset.style === 'outline') {
        <span class="vector outline" [style.mask-image]="'url(' + asset.url + ')'"></span>
      } @else {
        <img class="vector" [src]="asset.url" [width]="size()" [height]="size()" alt="" decoding="async"
          [attr.loading]="lazy() ? 'lazy' : null" (error)="brokenUrl.set(asset.url)">
      }
    } @else if (svg(); as markup) {
      <span class="legacy" [innerHTML]="markup"></span>
    } @else if (failed()) {
      <svg class="vector" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="8"/><path d="M9 12h6"/></svg>
    } @else if (legacy()?.() === undefined && legacy()) {
      <span class="vector"></span>
    }
  `,
  host: { 'aria-hidden': 'true', '[style.--symbol-size.px]': 'size()', '[class.fluid]': 'fluid()' },
  styles: [`
    :host, .legacy { display: contents; }
    .vector { display: block; width: var(--symbol-size, 28px); height: var(--symbol-size, 28px); max-width: 100%; max-height: 100%; object-fit: contain; }
    .outline { background: currentColor; mask-position: center; mask-repeat: no-repeat; mask-size: contain; }
    :host(.fluid) .vector { width: 100%; height: 100%; }
  `],
})
export class MenuSymbolComponent {
  readonly iconKey = input<string | null | undefined>();
  readonly size = input(28);
  readonly lazy = input(false);
  readonly fluid = input(false);
  readonly brokenUrl = signal('');
  private readonly sanitizer = inject(DomSanitizer);
  private readonly artwork = inject(LegacyMenuArtworkService);
  private readonly prefix = `pc-icon-${++instance}-`;

  private readonly asset = computed(() => gastronomyArtwork(this.iconKey() ?? ''));
  readonly vector = computed(() => this.asset()?.url === this.brokenUrl() ? null : this.asset());
  private readonly emoji = computed(() => emojiIcon(this.iconKey() ?? '')?.svg);
  readonly legacy = computed(() => this.asset() || this.emoji() ? undefined : this.artwork.artwork(this.iconKey() ?? ''));
  readonly failed = computed(() => this.legacy()?.() === null || this.asset()?.url === this.brokenUrl());
  readonly svg = computed(() => {
    const source = this.emoji() ?? this.legacy()?.();
    if (!source) return null;
    const markup = source
      .replace(/<svg\b([^>]*)>/, (_tag, attrs: string) =>
        `<svg${attrs.replace(/\s(?:width|height)="[^"]*"/g, '')} width="${this.size()}" height="${this.size()}"${this.fluid() ? ' style="width:100%;height:100%;display:block"' : ''}>`)
      .replace(/id="([^"]+)"/g, (_, id) => `id="${this.prefix}${id}"`)
      .replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${this.prefix}${id})`)
      .replace(/((?:xlink:)?href=")#([^"]+)"/g, (_, attr, id) => `${attr}#${this.prefix}${id}"`);
    // Only validated, allowlisted static artwork and known Unicode glyphs reach this point.
    return this.sanitizer.bypassSecurityTrustHtml(markup);
  });
}
