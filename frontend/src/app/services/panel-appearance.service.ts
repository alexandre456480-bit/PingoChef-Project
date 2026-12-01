import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';

export type PanelAppearance = 'light' | 'dark' | 'auto';
const storageKey = 'pingo-chef-panel-theme';

@Injectable({ providedIn: 'root' })
export class PanelAppearanceService {
  private readonly window = inject(DOCUMENT).defaultView;
  private readonly media = this.window?.matchMedia?.('(prefers-color-scheme: dark)');
  private readonly darkSystem = signal(this.media?.matches ?? true);
  private readonly selected = signal<PanelAppearance>(this.read());
  readonly preference = this.selected.asReadonly();
  readonly theme = computed(() => {
    const choice = this.preference();
    return choice === 'auto' ? this.darkSystem() ? 'dark' : 'light' : choice;
  });

  constructor() {
    const update = (event: MediaQueryListEvent) => this.darkSystem.set(event.matches);
    this.media?.addEventListener('change', update);
    inject(DestroyRef).onDestroy(() => this.media?.removeEventListener('change', update));
  }

  set(choice: PanelAppearance) {
    this.selected.set(choice);
    try { this.window?.localStorage.setItem(storageKey, choice); } catch { /* In-memory preference remains usable. */ }
  }

  private read(): PanelAppearance {
    try {
      const value = this.window?.localStorage.getItem(storageKey);
      if (value === 'light' || value === 'dark' || value === 'auto') return value;
    } catch { /* Storage can be unavailable. */ }
    return 'dark';
  }
}
