import { DatePipe } from '@angular/common';
import { ChangeDetectorRef, Component, DestroyRef, ElementRef, EventEmitter, Injector, Input, Output, afterNextRender, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { AuthService } from '../../../../services/auth.service';
import { ownerInitials, settingsSupportLink } from './settings-contact';

@Component({
  selector: 'app-settings-profile',
  imports: [DatePipe, FormsModule],
  template: `
    <section class="settings-card">
      <div class="settings-identity">
        <span class="settings-avatar" aria-hidden="true">{{ initials(auth.currentUser()?.name) }}</span>
        <div><h3>{{ auth.currentUser()?.name || 'Proprietário' }}</h3><p>Proprietário do estabelecimento</p></div>
        @if (!editing) { <button type="button" class="settings-button" data-edit-name [disabled]="refreshing" (click)="edit()">Editar nome</button> }
      </div>
      @if (editing) {
        <form (ngSubmit)="save()" class="settings-form">
          <label>Nome completo<input name="ownerName" [(ngModel)]="name" autocomplete="name" minlength="2"
            maxlength="120" required [readOnly]="saving" /></label>
          <div class="settings-actions">
            <button type="submit" class="settings-button primary" [disabled]="saving || name.trim().length < 2 || name.trim() === auth.currentUser()?.name">
              {{ saving ? 'Salvando…' : 'Salvar nome' }}
            </button>
            <button type="button" class="settings-button" [disabled]="saving" (click)="closeEditor()">Cancelar</button>
          </div>
        </form>
      }
      @if (error) { <p class="settings-error" role="alert">{{ error }}</p> }
      @if (saved) { <p class="settings-success" role="status">Nome atualizado.</p> }
    </section>
    <section class="settings-card">
      <h3>Dados da conta</h3>
      <dl class="settings-facts">
        <div><dt>E-mail de acesso</dt><dd>{{ auth.currentUser()?.email || 'Indisponível' }}</dd></div>
        <div><dt>Empresa vinculada</dt><dd>{{ auth.currentBusiness()?.name || 'Indisponível' }}</dd></div>
        @if (auth.currentUser()?.createdAt; as date) {
          <div><dt>Conta criada em</dt><dd>{{ date | date:'dd/MM/yyyy' }}</dd></div>
        }
      </dl>
      <div class="settings-actions">
        @if (auth.currentBusiness()) {
          <button type="button" class="settings-button" [disabled]="saving" (click)="company.emit()">Abrir Empresa</button>
        }
        <a [href]="emailChange">Solicitar alteração de e-mail</a>
      </div>
    </section>
  `,
})
export class SettingsProfileComponent {
  readonly auth = inject(AuthService);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  readonly initials = ownerInitials;
  readonly emailChange = settingsSupportLink('PingoChef – Alteração do e-mail de acesso');
  @Output() company = new EventEmitter<void>();
  @Output() busyChange = new EventEmitter<boolean>();
  @Input() refreshing = false;
  name = '';
  editing = false;
  saving = false;
  saved = false;
  error = '';

  edit() {
    this.name = this.auth.currentUser()?.name ?? '';
    this.saved = false;
    this.editing = true;
    this.focus('[name="ownerName"]');
  }

  closeEditor() {
    this.editing = false;
    this.error = '';
    this.focus('[data-edit-name]');
  }

  private focus(selector: string) {
    afterNextRender(() => this.element.nativeElement.querySelector<HTMLElement>(selector)?.focus(), { injector: this.injector });
  }

  save() {
    const name = this.name.trim();
    if (this.saving || name.length < 2 || name.length > 120 || name === this.auth.currentUser()?.name) return;
    this.error = '';
    this.saving = true;
    this.busyChange.emit(true);
    this.auth.updateProfile(name).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => {
      this.saving = false;
      this.busyChange.emit(false);
      this.cdr.markForCheck();
    })).subscribe({
      next: () => { this.saved = true; this.closeEditor(); },
      error: (error) => {
        this.error = error.status === 400 ? 'Confira o nome informado.'
          : error.status === 429 ? 'Aguarde antes de tentar novamente.' : 'Não foi possível atualizar o nome. Tente novamente.';
      },
    });
  }
}
