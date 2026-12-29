import { Component, Input } from '@angular/core';
import { hasMenuIcon } from '../../constants/menu-icon-reference';
import { HomeIconChoice, HomeIconSection } from '../../constants/home-icons';
import { MenuSymbolComponent } from '../menu-symbol/menu-symbol.component';

const defaults: Partial<Record<HomeIconSection, string>> = { home: '3d-bistro', combo: '3d-combo', best_seller: '3d-bestseller' };
@Component({
  selector: 'app-menu-home-icon', standalone: true,
  imports: [MenuSymbolComponent],
  template: `@if (choice !== null) {
    @if (iconKey; as key) { <span class="symbol"><app-menu-symbol [iconKey]="key" [fluid]="true" /></span> }
    @else if (section === 'featured_product') { <img src="/icons_chef_hat.webp" alt="" /> }
    @else { <span class="emoji">{{ section === 'promotion' ? '🔥' : '❤️' }}</span> }
  }`,
  host: { 'aria-hidden': 'true', '[class.no-icon]': 'choice === null' },
  styles: [`:host{display:inline-flex;width:28px;height:28px;flex-shrink:0;align-items:center;justify-content:center;color:inherit;vertical-align:middle}:host.no-icon{display:none}.symbol{display:flex;width:100%;height:100%}.symbol :is(svg){width:100%;height:100%}img{display:block;width:100%;height:100%;object-fit:contain}.emoji{font:24px/1 'Segoe UI Emoji','Apple Color Emoji',sans-serif}`],
})
export class MenuHomeIconComponent {
  @Input() section: HomeIconSection = 'home';
  @Input() choice: HomeIconChoice;
  get iconKey() {
    const key = this.choice ?? defaults[this.section];
    return hasMenuIcon(key) ? key : undefined;
  }
}
