import { ChangeDetectorRef, Component, DestroyRef, ElementRef, EventEmitter, Injector, Output, afterNextRender, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { LucideDynamicIcon, LucideTriangleAlert } from '@lucide/angular';
import { finalize } from 'rxjs';
import { AuthService } from '../../../../services/auth.service';
import { settingsSupportLink } from './settings-contact';

@Component({
  selector: 'app-settings-manage',
  imports: [FormsModule, LucideDynamicIcon],
  template: `
    <section class="settings-card">
      <h3>Preservação dos dados</h3>
      <p>Guarde uma cópia do cardápio antes de encerrar sua conta.</p>
      <button type="button" class="settings-button" [disabled]="busy" (click)="exportMenu.emit()">Abrir exportação do cardápio</button>
    </section>
    <section class="settings-card settings-danger">
      <div class="settings-identity">
        <span class="settings-icon"><svg [lucideIcon]="warning" [size]="23" aria-hidden="true"></svg></span>
        <div><h3>Excluir conta</h3><p>Seu cardápio sai do ar imediatamente e todas as sessões são encerradas.</p></div>
      </div>
      @if (error) { <p class="settings-error" role="alert">{{ error }}</p> }
      @if (!opened) {
        <button type="button" class="settings-button danger" data-open-deletion [disabled]="loading || !auth.currentBusiness()" (click)="open()">
          {{ loading ? 'Consultando prazo…' : 'Solicitar exclusão da conta' }}
        </button>
      } @else {
        <p>A exclusão dos dados e mídias fica agendada para {{ retentionDays }} dias após a confirmação.</p>
        <p>Para pedir o cancelamento durante esse prazo, <a [href]="contact">fale com o suporte</a>.</p>
        <form class="settings-form" (ngSubmit)="schedule()">
          <label>Senha atual<input name="deletionPassword" type="password" [(ngModel)]="password"
            autocomplete="current-password" maxlength="128" required [readOnly]="busy" /></label>
          <label>Digite EXCLUIR para confirmar<input name="deletionConfirmation" [(ngModel)]="confirmation"
            autocomplete="off" maxlength="7" required [readOnly]="busy" /></label>
          <label class="settings-checkbox"><input name="deletionAccepted" type="checkbox" [(ngModel)]="accepted" [disabled]="busy" required />
            Entendo que o cardápio sairá do ar e a exclusão dos dados será agendada.
          </label>
          <div class="settings-actions">
            <button type="submit" class="settings-button danger" [disabled]="busy || !ready">
              {{ busy ? 'Agendando…' : 'Agendar exclusão da conta' }}
            </button>
            <button type="button" class="settings-button" [disabled]="busy" (click)="cancel()">Cancelar</button>
          </div>
        </form>
      }
    </section>
  `,
})
export class SettingsManageComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  readonly warning = LucideTriangleAlert;
  readonly contact = settingsSupportLink('PingoChef – Cancelamento de exclusão de conta');
  @Output() exportMenu = new EventEmitter<void>();
  @Output() busyChange = new EventEmitter<boolean>();
  opened = false;
  loading = false;
  busy = false;
  error = '';
  retentionDays: number | null = null;
  password = '';
  confirmation = '';
  accepted = false;

  get ready() { return !!this.password && this.confirmation === 'EXCLUIR' && this.accepted; }

  open() {
    if (this.loading) return;
    this.error = '';
    this.loading = true;
    this.auth.ownerDeletionPolicy().pipe(takeUntilDestroyed(this.destroyRef), finalize(() => {
      this.loading = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: ({data}) => {
        this.retentionDays = data.retentionDays;
        this.opened = true;
        this.focus('[name="deletionPassword"]');
      },
      error: () => this.error = 'Não foi possível consultar o prazo de exclusão. Tente novamente.',
    });
  }

  cancel() {
    this.opened = false;
    this.password = this.confirmation = this.error = '';
    this.accepted = false;
    this.focus('[data-open-deletion]');
  }

  schedule() {
    const businessId = this.auth.currentBusiness()?.id;
    if (this.busy || !this.opened || !this.ready || !businessId) return;
    this.error = '';
    this.busy = true;
    this.busyChange.emit(true);
    this.auth.deleteAccount(this.password, businessId, this.confirmation).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => {
        this.busy = false;
        this.busyChange.emit(false);
        this.cdr.markForCheck();
      }),
    ).subscribe({
      next: ({data}) => {
        this.cancel();
        this.router.navigate(['/login'], {
          queryParams: { account: 'deletion-scheduled' }, state: { deletionScheduledAt: data?.scheduledAt },
        });
      },
      error: (error) => this.error = error.error?.error?.code === 'CURRENT_PASSWORD_INVALID' ? 'A senha atual não confere.'
        : error.status === 429 ? 'Aguarde antes de tentar novamente.' : 'Não foi possível agendar a exclusão. Tente novamente ou fale com o suporte.',
    });
  }

  private focus(selector: string) {
    afterNextRender(() => this.element.nativeElement.querySelector<HTMLElement>(selector)?.focus(), { injector: this.injector });
  }
}
