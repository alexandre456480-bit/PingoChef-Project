import { Component, ChangeDetectorRef, inject } from '@angular/core';
import { DesignService } from '../../../../services/design.service';
import { ImageCropService } from '../../../../services/image-crop.service';
import { MenuImageDirective } from '../../../../components/public-menu-view/menu-image.directive';

@Component({
  selector: 'app-home-side-image-editor',
  standalone: true,
  imports: [MenuImageDirective],
  template: `<section class="side-image-editor" aria-labelledby="side-image-title">
    <div class="side-image-heading">
      <span class="side-image-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <rect x="5" y="3" width="14" height="18" rx="3" />
          <circle cx="10" cy="8" r="1.5" />
          <path d="m5 17 5-5 4 4 3-3 2 2" />
        </svg>
      </span>
      <div class="side-image-copy">
        <div class="side-image-title-row">
          <h3 id="side-image-title">Imagem lateral do Início</h3>
          <span class="side-ratio-pill">9:16</span>
        </div>
        <p>Formato 9:16 exibido ao lado direito da primeira vitrine ativa no Início.</p>
      </div>
    </div>

    <div class="side-image-controls">
      @if (design.firstBlockImage().imageUrl; as image) {
        <img class="side-image-preview" [appMenuImage]="image" width="64" height="114" alt="Prévia da imagem lateral" />
      } @else {
        <div class="side-image-placeholder" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <rect x="3" y="3" width="18" height="18" rx="3" />
            <circle cx="9" cy="9" r="2" />
            <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
          </svg>
          <span>9:16</span>
        </div>
      }

      <div class="side-image-options">
        @if (design.firstBlockImage().imageUrl) {
          <label class="side-toggle-row">
            <input type="checkbox" [checked]="design.firstBlockImage().enabled" (change)="toggle($event)" />
            <span>Exibir imagem no Início</span>
          </label>
        }
        <div class="side-image-actions">
          <button type="button" class="side-btn-primary" (click)="fileInput.click()" [disabled]="busy">
            {{ design.firstBlockImage().imageUrl ? 'Trocar imagem' : 'Adicionar imagem 9:16' }}
          </button>
          @if (design.firstBlockImage().imageUrl) {
            <button type="button" class="side-btn-danger" (click)="design.setFirstBlockImage({ enabled: false, imageUrl: null })" [disabled]="busy">
              Remover
            </button>
          }
        </div>
        <p class="side-image-note">JPG, PNG, WebP ou AVIF · recorte automático em 9:16.</p>
        @if (status) {
          <p class="side-image-status" role="status">{{ status }}</p>
        }
      </div>
    </div>
    <input #fileInput type="file" accept="image/jpeg,image/png,image/webp,image/avif" (change)="selectImage($event)" hidden />
  </section>`,
  styles: [`:host{display:block}
.side-image-editor{padding:16px;border:1px solid var(--panel-border);border-radius:16px;background:var(--panel-surface-muted)}
.side-image-heading{display:flex;align-items:flex-start;gap:12px}
.side-image-icon{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;flex:0 0 36px;border-radius:10px;background:color-mix(in srgb,var(--panel-accent) 13%,transparent);color:var(--panel-accent)}
.side-image-icon svg{width:18px;height:18px}
.side-image-copy{min-width:0;flex:1}
.side-image-title-row{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
h3{margin:0;color:var(--panel-text);font:700 14px/1.3 Outfit,Inter,sans-serif}
.side-ratio-pill{padding:2px 7px;border-radius:999px;background:var(--panel-surface-inset);border:1px solid var(--panel-border);color:var(--panel-text-muted);font:700 10px/1.2 Inter,sans-serif;letter-spacing:.04em}
p{margin:4px 0 0;font:12px/1.45 Inter,sans-serif;color:var(--panel-text-muted)}
.side-image-controls{display:flex;align-items:center;gap:14px;margin-top:14px}
.side-image-preview{width:64px;height:114px;aspect-ratio:9/16;object-fit:cover;border-radius:12px;flex-shrink:0;border:1px solid var(--panel-border-strong);box-shadow:0 4px 12px rgba(45,27,46,.14)}
.side-image-placeholder{width:60px;height:106px;flex:0 0 60px;border-radius:12px;border:1.5px dashed var(--panel-border-strong);background:var(--panel-surface-inset);color:var(--panel-text-muted);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font:700 10px Inter,sans-serif}
.side-image-options{min-width:0;flex:1;display:flex;flex-direction:column;gap:8px}
.side-toggle-row{display:inline-flex;align-items:center;gap:8px;min-height:36px;font:600 12.5px Inter,sans-serif;color:var(--panel-text);cursor:pointer;width:fit-content}
.side-toggle-row input{accent-color:var(--panel-accent);width:16px;height:16px;margin:0}
.side-image-actions{display:flex;flex-wrap:wrap;gap:8px}
button{min-height:40px;padding:8px 13px;border:1px solid var(--panel-border-strong);border-radius:10px;background:var(--panel-surface);color:var(--panel-text);font:650 12px Inter,sans-serif;cursor:pointer;transition:background 150ms ease,border-color 150ms ease}
.side-btn-primary:hover:not(:disabled){border-color:var(--panel-accent);background:color-mix(in srgb,var(--panel-accent) 10%,var(--panel-surface))}
.side-btn-danger{color:var(--panel-danger);background:transparent}
.side-btn-danger:hover:not(:disabled){border-color:var(--panel-danger);background:color-mix(in srgb,var(--panel-danger) 10%,transparent)}
button:disabled{opacity:.5;cursor:wait}
button:focus-visible,input:focus-visible{outline:2px solid var(--panel-accent);outline-offset:2px}
.side-image-note{margin:0;font-size:11px;color:var(--panel-text-muted)}
.side-image-status{margin:0;font-size:11.5px;color:var(--panel-danger);font-weight:600}
@media(max-width:420px){.side-image-editor{padding:13px}.side-image-controls{align-items:flex-start;gap:12px}.side-image-preview{width:56px;height:100px}.side-image-placeholder{width:54px;height:96px;flex-basis:54px}}`]
})
export class HomeSideImageEditorComponent {
  readonly design = inject(DesignService);
  private crop = inject(ImageCropService);
  private cdr = inject(ChangeDetectorRef);
  busy = false;
  status = '';
  toggle(event: Event) {
    this.design.setFirstBlockImage({ ...this.design.firstBlockImage(), enabled: (event.target as HTMLInputElement).checked });
  }
  selectImage(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.busy) return;
    this.busy = true;
    this.status = '';
    this.crop.open(file, { title: 'Imagem lateral do Início', ratio: 9 / 16 }).subscribe({
      next: image => {
        if (image) this.design.setFirstBlockImage({ enabled: true, imageUrl: image });
        this.busy = false;
        this.cdr.markForCheck();
      },
      error: error => {
        this.busy = false;
        this.status = error?.message || 'Não foi possível carregar a imagem.';
        this.cdr.markForCheck();
      }
    });
  }
}
