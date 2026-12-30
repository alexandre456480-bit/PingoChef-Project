import { Component, EventEmitter, HostListener, Input, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PaletteColors, colorLuminance } from '../../../../services/design.service';

interface ColorTokenMeta {
  key: keyof PaletteColors;
  label: string;
  description: string;
}

interface ColorTokenGroup {
  title: string;
  tokens: ColorTokenMeta[];
}

interface QuickBasePreset {
  label: string;
  colors: PaletteColors;
}

@Component({
  selector: 'app-custom-colors-modal',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="ccm-backdrop" (click)="onBackdropClick($event)">
      <div
        class="ccm-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="custom-colors-modal-title"
        (click)="$event.stopPropagation()">

        <header class="ccm-header">
          <div class="ccm-head-left">
            <span class="ccm-icon-badge" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/>
                <circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/>
                <circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/>
                <circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/>
                <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>
              </svg>
            </span>
            <div class="ccm-head-text">
              <h3 id="custom-colors-modal-title" class="ccm-title">Personalizar Cores</h3>
              <p class="ccm-subtitle">Mudanças refletem ao vivo no cardápio</p>
            </div>
          </div>

          <button
            type="button"
            class="ccm-close-btn"
            aria-label="Fechar editor de cores"
            (click)="close.emit()">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
              <path d="M18 6 6 18M6 6l12 12"/>
            </svg>
          </button>
        </header>

        <div class="ccm-body">
          <!-- Mini-Preview ao vivo + indicador de contraste WCAG -->
          <section class="ccm-preview-card" [style.background]="colors.background" [style.border-color]="colors.secondary + '55'" aria-label="Prévia das cores selecionadas">
            <div class="ccm-preview-top">
              <div class="ccm-preview-pills">
                <span class="ccm-preview-pill" [style.background]="colors.primary" [style.color]="onPrimaryColor">Ativa</span>
                <span class="ccm-preview-pill inactive" [style.background]="colors.surface" [style.color]="colors.textPrimary" [style.border-color]="colors.secondary + '70'">Categoria</span>
              </div>
              <span class="ccm-contrast-badge" [attr.data-level]="contrastInfo.level" [title]="'Contraste entre Texto Principal e Fundo dos Cards: ' + contrastInfo.ratio.toFixed(1) + ':1'">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  @if (contrastInfo.level === 'good') {
                    <polyline points="20 6 9 17 4 12"/>
                  } @else {
                    <circle cx="12" cy="12" r="9"/>
                    <line x1="12" y1="8" x2="12" y2="12"/>
                    <line x1="12" y1="16" x2="12.01" y2="16"/>
                  }
                </svg>
                {{ contrastInfo.label }}
              </span>
            </div>

            <div class="ccm-mini-item" [style.background]="colors.surface" [style.border-color]="colors.secondary + '55'">
              <div class="ccm-mini-copy">
                <strong [style.color]="colors.textPrimary">Prato da Casa</strong>
                <span [style.color]="colors.textSecondary">Descrição curta do item</span>
                <em [style.color]="colors.accent">R$ 34,90</em>
              </div>
              <span class="ccm-mini-cta" [style.background]="colors.primary" [style.color]="onPrimaryColor">Ver</span>
            </div>
          </section>

          <!-- Bases rápidas opcionais -->
          <div class="ccm-presets-bar">
            <span class="ccm-presets-label">Partir de uma base:</span>
            <div class="ccm-presets-list">
              @for (preset of quickBases; track preset.label) {
                <button type="button" class="ccm-preset-pill" (click)="applyPreset(preset.colors)">
                  <span class="ccm-preset-dots" aria-hidden="true">
                    <i [style.background]="preset.colors.primary"></i>
                    <i [style.background]="preset.colors.accent"></i>
                    <i [style.background]="preset.colors.background"></i>
                  </span>
                  <span>{{ preset.label }}</span>
                </button>
              }
            </div>
          </div>

          <!-- Grupos das 7 cores -->
          <div class="ccm-groups">
            @for (group of tokenGroups; track group.title) {
              <fieldset class="ccm-group">
                <legend class="ccm-group-title">{{ group.title }}</legend>
                <div class="ccm-group-grid">
                  @for (token of group.tokens; track token.key) {
                    <div class="ccm-token-row">
                      <label class="ccm-swatch" [style.background]="colors[token.key]" [attr.title]="'Escolher ' + token.label">
                        <input
                          type="color"
                          class="ccm-native-color"
                          [attr.aria-label]="token.label"
                          [value]="normalizeForColorInput(colors[token.key])"
                          (input)="onNativeColorInput(token.key, $event)" />
                      </label>

                      <div class="ccm-token-meta">
                        <span class="ccm-token-label">{{ token.label }}</span>
                        <span class="ccm-token-desc">{{ token.description }}</span>
                      </div>

                      <div class="ccm-hex-wrap">
                        <span class="ccm-hex-hash" aria-hidden="true">#</span>
                        <input
                          type="text"
                          class="ccm-hex-input"
                          maxlength="7"
                          autocomplete="off"
                          spellcheck="false"
                          [attr.aria-label]="'Código HEX de ' + token.label"
                          [value]="displayHex(colors[token.key])"
                          (input)="onHexInput(token.key, $event, false)"
                          (change)="onHexInput(token.key, $event, true)"
                          (blur)="onHexInput(token.key, $event, true)" />
                      </div>
                    </div>
                  }
                </div>
              </fieldset>
            }
          </div>
        </div>

        <footer class="ccm-footer">
          <button
            type="button"
            class="ccm-btn ccm-btn-secondary"
            [disabled]="!hasChanges"
            (click)="resetToInitial()">
            Desfazer
          </button>
          <button
            type="button"
            class="ccm-btn ccm-btn-primary"
            (click)="close.emit()">
            Concluir
          </button>
        </footer>
      </div>
    </div>
  `,
  styles: [`
    :host { display: contents; }

    .ccm-backdrop {
      position: fixed;
      inset: 0;
      z-index: 1200;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 18px;
      background: rgba(20, 10, 18, 0.58);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      animation: ccmFade 0.18s ease-out;
    }

    .ccm-dialog {
      width: min(740px, 100%);
      max-height: min(88dvh, 720px);
      display: flex;
      flex-direction: column;
      border-radius: 20px;
      background: var(--panel-surface, #281320);
      color: var(--panel-text, #fff8e6);
      border: 1px solid var(--panel-border-strong, rgba(255, 255, 255, 0.16));
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.34);
      overflow: hidden;
      animation: ccmPop 0.22s cubic-bezier(0.22, 1, 0.36, 1);
    }

    @keyframes ccmFade {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes ccmPop {
      from { opacity: 0; transform: translateY(10px) scale(0.98); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }

    .ccm-header {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 16px 20px;
      border-bottom: 1px solid var(--panel-border, rgba(255, 255, 255, 0.1));
      background: var(--panel-surface-strong, #391b2b);
    }

    .ccm-head-left {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
    }

    .ccm-icon-badge {
      flex-shrink: 0;
      width: 40px;
      height: 40px;
      border-radius: 12px;
      display: grid;
      place-items: center;
      background: color-mix(in srgb, var(--panel-accent, #f47b20) 16%, transparent);
      color: var(--panel-accent, #f47b20);
      border: 1px solid color-mix(in srgb, var(--panel-accent, #f47b20) 30%, transparent);
    }

    .ccm-head-text { min-width: 0; }
    .ccm-title {
      margin: 0;
      font-family: 'Outfit', sans-serif;
      font-size: 1.08rem;
      font-weight: 700;
      color: var(--panel-text, #fff8e6);
      line-height: 1.25;
    }
    .ccm-subtitle {
      margin: 2px 0 0;
      font-size: 0.78rem;
      color: var(--panel-text-muted, #aa99a7);
      line-height: 1.3;
    }

    .ccm-close-btn {
      flex-shrink: 0;
      width: 40px;
      height: 40px;
      border-radius: 12px;
      border: 1px solid var(--panel-border, rgba(255, 255, 255, 0.12));
      background: var(--panel-surface-inset, #21101d);
      color: var(--panel-text-soft, #d8cad5);
      display: grid;
      place-items: center;
      cursor: pointer;
      transition: border-color 0.16s ease, color 0.16s ease, background 0.16s ease;
    }
    .ccm-close-btn:hover {
      border-color: var(--panel-accent, #f47b20);
      color: var(--panel-text, #fff8e6);
    }
    .ccm-close-btn:focus-visible,
    .ccm-preset-pill:focus-visible,
    .ccm-btn:focus-visible,
    .ccm-swatch:focus-within,
    .ccm-hex-wrap:focus-within {
      outline: none;
      box-shadow: var(--panel-focus, 0 0 0 3px rgba(244, 123, 32, 0.28));
      border-color: var(--panel-accent, #f47b20);
    }

    .ccm-body {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      padding: 16px 20px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .ccm-preview-card {
      border-radius: 14px;
      border: 1px solid var(--panel-border, rgba(255, 255, 255, 0.12));
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .ccm-preview-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }

    .ccm-preview-pills { display: flex; align-items: center; gap: 6px; }
    .ccm-preview-pill {
      font-size: 0.72rem;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: 999px;
      border: 1px solid transparent;
      line-height: 1.2;
    }

    .ccm-contrast-badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px 9px;
      border-radius: 999px;
      font-size: 0.7rem;
      font-weight: 700;
      line-height: 1.2;
      background: #142b1d;
      color: #6ee7b7;
      border: 1px solid rgba(110, 231, 183, 0.35);
    }
    .ccm-contrast-badge[data-level='medium'] {
      background: #33250c;
      color: #fcd34d;
      border-color: rgba(252, 211, 77, 0.4);
    }
    .ccm-contrast-badge[data-level='low'] {
      background: #36141d;
      color: #fda4af;
      border-color: rgba(253, 164, 175, 0.42);
    }

    .ccm-mini-item {
      border-radius: 12px;
      border: 1px solid transparent;
      padding: 10px 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .ccm-mini-copy {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    .ccm-mini-copy strong { font-size: 0.85rem; line-height: 1.2; }
    .ccm-mini-copy span { font-size: 0.72rem; line-height: 1.25; }
    .ccm-mini-copy em { font-size: 0.8rem; font-style: normal; font-weight: 800; margin-top: 2px; }
    .ccm-mini-cta {
      flex-shrink: 0;
      font-size: 0.72rem;
      font-weight: 700;
      padding: 6px 12px;
      border-radius: 999px;
    }

    .ccm-presets-bar {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .ccm-presets-label {
      font-size: 0.74rem;
      font-weight: 700;
      color: var(--panel-text-muted, #aa99a7);
      white-space: nowrap;
    }
    .ccm-presets-list {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .ccm-preset-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 10px;
      border-radius: 999px;
      border: 1px solid var(--panel-border-strong, rgba(255, 255, 255, 0.14));
      background: var(--panel-surface-inset, #21101d);
      color: var(--panel-text-soft, #d8cad5);
      font: inherit;
      font-size: 0.74rem;
      font-weight: 600;
      cursor: pointer;
      transition: border-color 0.16s ease, color 0.16s ease;
    }
    .ccm-preset-pill:hover {
      border-color: var(--panel-accent, #f47b20);
      color: var(--panel-text, #fff8e6);
    }
    .ccm-preset-dots {
      display: inline-flex;
      align-items: center;
    }
    .ccm-preset-dots i {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      border: 1px solid rgba(0, 0, 0, 0.25);
      margin-left: -3px;
    }
    .ccm-preset-dots i:first-child { margin-left: 0; }

    .ccm-groups {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .ccm-group {
      margin: 0;
      padding: 0;
      border: 0;
      min-width: 0;
    }
    .ccm-group-title {
      padding: 0;
      margin: 0 0 8px;
      font-size: 0.72rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--panel-accent, #f47b20);
    }
    .ccm-group-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }

    .ccm-token-row {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      padding: 8px 10px;
      border-radius: 12px;
      background: var(--panel-surface-inset, #21101D);
      border: 1px solid var(--panel-border, rgba(255, 255, 255, 0.1));
    }

    .ccm-swatch {
      flex-shrink: 0;
      width: 38px;
      height: 38px;
      border-radius: 10px;
      border: 2px solid var(--panel-border-strong, rgba(255, 255, 255, 0.22));
      box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.12), 0 2px 6px rgba(0, 0, 0, 0.18);
      position: relative;
      overflow: hidden;
      cursor: pointer;
    }
    .ccm-native-color {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      opacity: 0;
      cursor: pointer;
      border: 0;
      padding: 0;
    }

    .ccm-token-meta {
      flex: 1 1 auto;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    .ccm-token-label {
      font-size: 0.82rem;
      font-weight: 700;
      color: var(--panel-text, #fff8e6);
      line-height: 1.2;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ccm-token-desc {
      font-size: 0.7rem;
      color: var(--panel-text-muted, #aa99a7);
      line-height: 1.25;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .ccm-hex-wrap {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      gap: 2px;
      padding: 5px 8px;
      border-radius: 8px;
      background: var(--panel-surface-strong, #391b2b);
      border: 1px solid var(--panel-border-strong, rgba(255, 255, 255, 0.16));
    }
    .ccm-hex-hash {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.76rem;
      font-weight: 700;
      color: var(--panel-text-muted, #aa99a7);
      user-select: none;
    }
    .ccm-hex-input {
      width: 58px;
      padding: 0 !important;
      border: 0 !important;
      background: transparent !important;
      box-shadow: none !important;
      color: var(--panel-text, #fff8e6);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.8rem;
      font-weight: 700;
      text-transform: uppercase;
      outline: none;
    }

    .ccm-footer {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 14px 20px;
      border-top: 1px solid var(--panel-border, rgba(255, 255, 255, 0.1));
      background: var(--panel-surface-strong, #391b2b);
    }

    .ccm-btn {
      min-height: 44px;
      padding: 0 20px;
      border-radius: 12px;
      font: inherit;
      font-size: 0.88rem;
      font-weight: 700;
      cursor: pointer;
      transition: background 0.16s ease, border-color 0.16s ease, opacity 0.16s ease;
    }
    .ccm-btn-secondary {
      background: var(--panel-surface-inset, #21101d);
      color: var(--panel-text-soft, #d8cad5);
      border: 1px solid var(--panel-border-strong, rgba(255, 255, 255, 0.18));
    }
    .ccm-btn-secondary:hover:not(:disabled) {
      border-color: var(--panel-accent, #f47b20);
      color: var(--panel-text, #fff8e6);
    }
    .ccm-btn-secondary:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .ccm-btn-primary {
      background: var(--panel-action, #8b1528);
      color: #fff;
      border: 1px solid transparent;
      box-shadow: 0 6px 16px rgba(139, 21, 40, 0.25);
    }
    .ccm-btn-primary:hover {
      background: var(--panel-action-hover, #701020);
    }

    @media (max-width: 680px) {
      .ccm-backdrop { padding: 10px; }
      .ccm-dialog {
        max-height: 92dvh;
        border-radius: 18px;
      }
      .ccm-header { padding: 14px 16px; }
      .ccm-body { padding: 14px 16px; gap: 14px; }
      .ccm-group-grid { grid-template-columns: 1fr; }
      .ccm-footer { padding: 12px 16px; }
      .ccm-btn { flex: 1 1 0; }
      .ccm-close-btn { width: 44px; height: 44px; }
    }

    @media (max-width: 360px) {
      .ccm-token-row { gap: 8px; padding: 7px 8px; }
      .ccm-swatch { width: 34px; height: 34px; }
      .ccm-hex-input { width: 52px; font-size: 0.76rem; }
    }

    @media (prefers-reduced-motion: reduce) {
      .ccm-backdrop, .ccm-dialog { animation: none; }
      .ccm-close-btn, .ccm-preset-pill, .ccm-btn { transition: none; }
    }
  `]
})
export class CustomColorsModalComponent implements OnInit {
  @Input({ required: true }) colors!: PaletteColors;
  @Output() colorChange = new EventEmitter<{ key: keyof PaletteColors; value: string }>();
  @Output() applyAllColors = new EventEmitter<PaletteColors>();
  @Output() close = new EventEmitter<void>();

  initialColors!: PaletteColors;

  readonly tokenGroups: ColorTokenGroup[] = [
    {
      title: 'Marca & Destaque',
      tokens: [
        { key: 'primary', label: 'Cor Primária', description: 'Botões e marca' },
        { key: 'secondary', label: 'Cor Secundária', description: 'Bordas e detalhes' },
        { key: 'accent', label: 'Destaque & Preços', description: 'Preços e ofertas' }
      ]
    },
    {
      title: 'Superfícies',
      tokens: [
        { key: 'background', label: 'Fundo da Página', description: 'Fundo geral' },
        { key: 'surface', label: 'Fundo dos Cards', description: 'Cards e modais' }
      ]
    },
    {
      title: 'Textos',
      tokens: [
        { key: 'textPrimary', label: 'Texto Principal', description: 'Títulos e pratos' },
        { key: 'textSecondary', label: 'Texto Secundário', description: 'Descrições e apoio' }
      ]
    }
  ];

  readonly quickBases: QuickBasePreset[] = [
    {
      label: 'Claro Quente',
      colors: {
        primary: '#8B1528',
        secondary: '#D26E2D',
        accent: '#F47B20',
        background: '#FAF5F0',
        surface: '#FFFFFF',
        textPrimary: '#2D1822',
        textSecondary: '#6E5D65'
      }
    },
    {
      label: 'Dark Sofisticado',
      colors: {
        primary: '#C98A5B',
        secondary: '#4A3F4B',
        accent: '#F59E0B',
        background: '#161116',
        surface: '#241D25',
        textPrimary: '#F7F1EE',
        textSecondary: '#B9ABB5'
      }
    },
    {
      label: 'Botânico',
      colors: {
        primary: '#2F5D46',
        secondary: '#A9A17C',
        accent: '#B85A34',
        background: '#FBF7EE',
        surface: '#FFFFFF',
        textPrimary: '#24322A',
        textSecondary: '#58675F'
      }
    },
    {
      label: 'Bistrô Azul',
      colors: {
        primary: '#1E3A5F',
        secondary: '#8DA4BF',
        accent: '#D97706',
        background: '#F4F7FA',
        surface: '#FFFFFF',
        textPrimary: '#172536',
        textSecondary: '#546578'
      }
    }
  ];

  ngOnInit(): void {
    this.initialColors = { ...this.colors };
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close.emit();
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close.emit();
    }
  }

  get hasChanges(): boolean {
    if (!this.initialColors) return false;
    return (Object.keys(this.initialColors) as (keyof PaletteColors)[]).some(
      key => this.normalizeForColorInput(this.colors[key]) !== this.normalizeForColorInput(this.initialColors[key])
    );
  }

  get onPrimaryColor(): string {
    return colorLuminance(this.normalizeForColorInput(this.colors.primary)) > 0.48 ? '#181116' : '#FFFFFF';
  }

  get contrastInfo(): { ratio: number; level: 'good' | 'medium' | 'low'; label: string } {
    const l1 = colorLuminance(this.normalizeForColorInput(this.colors.textPrimary));
    const l2 = colorLuminance(this.normalizeForColorInput(this.colors.surface));
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    if (ratio >= 4.5) return { ratio, level: 'good', label: 'Contraste ótimo' };
    if (ratio >= 3) return { ratio, level: 'medium', label: 'Contraste médio' };
    return { ratio, level: 'low', label: 'Contraste baixo' };
  }

  displayHex(value: string): string {
    return (value || '').replace(/^#/, '').toUpperCase();
  }

  normalizeForColorInput(value: string): string {
    const cleaned = (value || '').trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{6}$/.test(cleaned)) return '#' + cleaned.toUpperCase();
    if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
      return '#' + cleaned.split('').map(c => c + c).join('').toUpperCase();
    }
    return '#8B1528';
  }

  onNativeColorInput(key: keyof PaletteColors, event: Event): void {
    const value = (event.target as HTMLInputElement).value.toUpperCase();
    this.colorChange.emit({ key, value });
  }

  onHexInput(key: keyof PaletteColors, event: Event, commitShort: boolean): void {
    const input = event.target as HTMLInputElement;
    const raw = input.value.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{6}$/.test(raw)) {
      this.colorChange.emit({ key, value: '#' + raw.toUpperCase() });
      return;
    }
    if (commitShort && /^[0-9a-fA-F]{3}$/.test(raw)) {
      const expanded = raw.split('').map(c => c + c).join('').toUpperCase();
      this.colorChange.emit({ key, value: '#' + expanded });
      input.value = expanded;
      return;
    }
    if (commitShort) {
      input.value = this.displayHex(this.colors[key]);
    }
  }

  applyPreset(colors: PaletteColors): void {
    this.applyAllColors.emit({ ...colors });
  }

  resetToInitial(): void {
    this.applyAllColors.emit({ ...this.initialColors });
  }
}
