import { Component, ElementRef, ViewChild, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon, LucideShieldCheck } from '@lucide/angular';
import { PublicPrivacyService } from '../../services/public-privacy.service';

@Component({
  selector: 'app-menu-privacy',
  imports: [RouterLink, LucideDynamicIcon],
  template: `
    @if (mode() === 'notice') {
      @if (privacy.ready() && !privacy.hasChoice()) {
        <section class="notice" aria-label="Sua privacidade">
          <h2><svg [lucideIcon]="shield" [size]="17" aria-hidden="true"></svg> Sua privacidade</h2>
          <p>Utilizamos cookies e tecnologias semelhantes para o funcionamento do cardápio. Com sua autorização, coletamos também estatísticas de navegação.</p>
          <div class="actions">
            <button type="button" [disabled]="privacy.saving()" (click)="privacy.save(false)">Só essenciais</button>
            <button type="button" [disabled]="privacy.saving()" (click)="privacy.save(true)">Aceitar todos</button>
          </div>
          <div class="links">
            <button class="link" type="button" (click)="customize.emit()">Personalizar preferências</button>
            <a [routerLink]="['/m', slug(), 'privacidade']">Política de privacidade</a>
          </div>
          @if (privacy.error()) { <p role="alert">{{ privacy.error() }}</p> }
        </section>
      }
    } @else {
      <dialog #dialog aria-labelledby="pc-privacy-title" (close)="restoreFocus()">
        <h2 id="pc-privacy-title"><svg [lucideIcon]="shield" [size]="20" aria-hidden="true"></svg> Privacidade e cookies</h2>
        <div class="preference">
          <strong>Recursos essenciais</strong> <span class="status">Sempre ativos</span>
          <p>Mantêm o carrinho, lembram sua escolha de privacidade e ajudam a proteger as curtidas contra abuso.</p>
        </div>
        <div class="preference">
          <label><input #option type="checkbox" [checked]="selection()" [disabled]="privacy.signalActive() || privacy.saving()"
            (change)="selection.set(option.checked)"> Estatísticas de navegação</label>
          <p>Medem visitas e interações para ajudar a melhorar o cardápio. Você pode voltar aqui para mudar a sua escolha.</p>
          @if (privacy.signalActive()) { <p>Seu navegador pediu para limitar o rastreamento. As estatísticas estão desativadas.</p> }
        </div>
        <div class="actions">
          <button type="button" [disabled]="privacy.saving()" (click)="save(false)">Só essenciais</button>
          <button type="button" [disabled]="privacy.saving() || privacy.signalActive()" (click)="save(true)">Aceitar todos</button>
        </div>
        <div class="links">
          <button type="button" [disabled]="privacy.saving()" (click)="save(selection())">Salvar preferências</button>
          <button class="link" type="button" (click)="dialog.close()">Fechar</button>
        </div>
        @if (privacy.error()) { <p role="alert">{{ privacy.error() }}</p> }
        @else if (privacy.saving()) { <p role="status">Salvando sua escolha…</p> }
        @else if (submitted() && privacy.hasChoice()) { <p role="status">Preferência salva.</p> }
        <a [routerLink]="['/m', slug(), 'privacidade']">Política de privacidade</a>
      </dialog>
    }
  `,
  styles: `
    :host { color: #29222a; font: 400 .82rem/1.45 var(--body-font, system-ui); }
    .notice, dialog { box-sizing: border-box; color: #29222a; background: #fff;
      background: color-mix(in srgb, var(--primary-color, #f47b20) 5%, white);
      border: 1px solid #dad1cd; border-radius: 15px; text-align: start; padding: .85rem; }
    .notice {
      width: 100%; padding: .6rem .75rem .35rem; border-radius: 12px;
      box-shadow: 0 4px 16px #0002; font-size: .75rem; line-height: 1.35;
    }
    .notice h2 { margin-bottom: .2rem; font-size: .84rem; }
    .notice p { margin-bottom: .45rem; }
    .notice .actions { gap: .4rem; }
    .notice .actions button { min-height: 44px; padding: .25rem .4rem; }
    .notice .links { margin-top: 0; justify-content: space-between; gap: 0 .35rem; }
    .notice .links > * { display: inline-flex; align-items: center; min-height: 36px; }
    @container (min-width: 410px) {
      .notice { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 .65rem; }
      .notice h2, .notice p { grid-column: 1; }
      .notice .actions { grid-area: 1 / 2 / span 2 / 3; align-self: center; }
      .notice .links, .notice p[role="alert"] { grid-column: 1 / -1; }
    }
    dialog { width: min(calc(100vw - 2rem), 27rem); padding: 1.15rem; max-height: calc(100dvh - 2rem); }
    dialog::backdrop { background: #140d18a8; }
    h2 { display: flex; align-items: center; gap: .45rem; font-size: 1rem; margin: 0 0 .45rem; }
    p { margin: 0 0 .65rem; }
    .actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem; }
    button { color: inherit; background: #fff; border: 1px solid #786b73; border-radius: 8px;
      min-height: 42px; padding: .35rem .5rem; font: inherit; font-weight: 650; cursor: pointer; }
    button:hover { background: #f5edeb; }
    button:disabled { opacity: .65; cursor: default; }
    .links { display: flex; align-items: center; flex-wrap: wrap; gap: 0 .65rem; margin: .4rem 0 0; }
    a, button.link { color: #493143; text-decoration: underline; text-underline-offset: .13em; }
    button.link { border: 0; background: transparent; padding-inline: 0; min-height: 36px; }
    .preference { border-block-start: 1px solid #ddd3d2; padding-top: .65rem; margin-top: .65rem; }
    .preference label { display: flex; align-items: center; min-height: 42px; gap: .4rem; font-weight: 700; }
    .preference input { width: 1.1rem; height: 1.1rem; accent-color: #69374b; }
    .status { margin-inline-start: .25rem; color: #574951; }
    :where(a, button, input):focus-visible { outline: 2px solid #69374b; outline-offset: 2px; }
  `,
})
export class MenuPrivacyComponent {
  readonly mode = input.required<'notice' | 'dialog'>();
  readonly slug = input.required<string>();
  readonly customize = output<void>();
  protected readonly privacy = inject(PublicPrivacyService);
  protected readonly shield = LucideShieldCheck;
  protected readonly selection = signal(false);
  protected readonly submitted = signal(false);
  private opener?: HTMLElement;
  @ViewChild('dialog') private dialog?: ElementRef<HTMLDialogElement>;

  open(opener: HTMLElement | null = document.activeElement as HTMLElement | null): void {
    this.opener = opener ?? undefined;
    this.selection.set(this.privacy.statistics());
    this.submitted.set(false);
    this.dialog?.nativeElement.showModal();
  }

  protected save(statistics: boolean): void {
    this.selection.set(statistics);
    this.submitted.set(true);
    this.privacy.save(statistics);
  }

  protected restoreFocus(): void {
    this.opener?.focus();
    this.opener = undefined;
  }
}
