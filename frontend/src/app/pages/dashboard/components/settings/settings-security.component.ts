import { DatePipe } from '@angular/common';
import { ChangeDetectorRef, Component, DestroyRef, ElementRef, EventEmitter, Injector, OnInit, Output, afterNextRender, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideDynamicIcon, LucideEye, LucideEyeOff, LucideMonitor, LucideSmartphone, LucideTablet } from '@lucide/angular';
import { finalize } from 'rxjs';
import { AuthService, OwnerDevice } from '../../../../services/auth.service';

@Component({
  selector: 'app-settings-security',
  imports: [FormsModule, DatePipe, LucideDynamicIcon, RouterLink],
  template: `
    <section class="settings-card">
      <h3>Senha de acesso</h3>
      <p>Ao alterar a senha, todas as sessões são encerradas. Você precisará entrar novamente.</p>
      @if (!showPasswordForm) {
        <button type="button" class="settings-button" data-open-password [disabled]="busy" (click)="openPassword()">Alterar senha</button>
      } @else {
        <form class="settings-form" (ngSubmit)="updatePassword()">
          @for (field of fields; track field.id) {
            <div class="settings-password">
              <label [attr.for]="'settings-' + field.id">{{ field.label }}</label>
              <div>
                <input [id]="'settings-' + field.id" [name]="field.id" [type]="visible[field.id] ? 'text' : 'password'"
                  [(ngModel)]="password[field.id]" [attr.autocomplete]="field.autocomplete" maxlength="128"
                  required [readOnly]="busy" />
                <button type="button" class="settings-icon-button" [attr.aria-label]="(visible[field.id] ? 'Ocultar ' : 'Mostrar ') + field.revealLabel"
                  [attr.aria-pressed]="visible[field.id]" (click)="visible[field.id] = !visible[field.id]">
                  <svg [lucideIcon]="visible[field.id] ? eyeOff : eye" [size]="18" aria-hidden="true"></svg>
                </button>
              </div>
            </div>
          }
          <ul class="settings-checklist">
            <li>{{ password.next.length >= 8 ? 'Atendido' : 'Pendente' }} · Entre 8 e 128 caracteres</li>
            <li>{{ password.next && password.current && password.next !== password.current ? 'Atendido' : 'Pendente' }} · Diferente da senha atual</li>
            <li>{{ password.confirmation && password.next === password.confirmation ? 'Atendido' : 'Pendente' }} · As senhas coincidem</li>
          </ul>
          @if (passwordError) { <p class="settings-error" role="alert">{{ passwordError }}</p> }
          <div class="settings-actions">
            <button type="submit" class="settings-button primary" [disabled]="busy || !passwordReady">
              {{ busy ? 'Atualizando…' : 'Confirmar alteração' }}
            </button>
            <button type="button" class="settings-button" [disabled]="busy" (click)="cancelPassword()">Cancelar</button>
          </div>
          @if (!busy) { <p><a class="settings-recovery-link" routerLink="/forgot-password">Esqueci minha senha</a></p> }
        </form>
      }
    </section>
    <section class="settings-card">
      <h3>Dispositivos e sessões</h3>
      <p>O navegador fornece estimativas sobre o dispositivo. Sessões expiradas saem da lista.</p>
      @if (loading) { <p role="status">Carregando sessões…</p> }
      @if (sessionError) { <p class="settings-error" role="alert">{{ sessionError }}</p> }
      @if (loadFailed) { <button type="button" class="settings-button" (click)="loadSessions()">Tentar novamente</button> }
      @if (!loading && !loadFailed && !sessions.length) { <p role="status">Nenhuma sessão ativa encontrada.</p> }
      @if (sessionNotice) { <p class="settings-success" role="status">{{ sessionNotice }}</p> }
      @if (sessions.length) {
        <ul class="settings-devices">
          @for (device of sessions; track device.id) {
            <li>
              <span class="settings-icon"><svg [lucideIcon]="deviceIcon(device.deviceType)" [size]="19" aria-hidden="true"></svg></span>
              <div>
                <strong>{{ deviceName(device.deviceType) }}</strong>
                @if (device.current) { <span class="settings-badge">Sessão atual</span> }
                <p>{{ device.browser || 'Navegador desconhecido' }} · {{ device.operatingSystem || 'Sistema desconhecido' }}</p>
                <p>Início {{ device.createdAt | date:'dd/MM/yyyy HH:mm' }} · Última atividade {{ device.lastActiveAt | date:'dd/MM/yyyy HH:mm' }}</p>
                @if (ending === device.id) {
                  <div class="settings-actions">
                    <button type="button" class="settings-button danger" data-confirm-device [disabled]="busy" (click)="endDevice(device.id)">{{ busy ? 'Encerrando…' : 'Confirmar encerramento' }}</button>
                    <button type="button" class="settings-button" [disabled]="busy" (click)="cancelDevice(device.id)">Cancelar</button>
                  </div>
                }
              </div>
              @if (!device.current && ending !== device.id) {
                <button type="button" class="settings-button" [attr.data-end-device]="device.id" [disabled]="busy" (click)="askDevice(device.id)">Encerrar sessão</button>
              }
            </li>
          }
        </ul>
      }
      @if (confirmAll) {
        <div class="settings-confirm">
          <p>Você também sairá deste dispositivo e precisará entrar novamente.</p>
          <div class="settings-actions">
            <button type="button" class="settings-button danger" data-confirm-all [disabled]="busy" (click)="endAll()">{{ busy ? 'Encerrando…' : 'Confirmar saída de todos' }}</button>
            <button type="button" class="settings-button" [disabled]="busy" (click)="askAll(false)">Cancelar</button>
          </div>
        </div>
      } @else {
        <button type="button" class="settings-button" data-open-all [disabled]="busy" (click)="askAll(true)">Sair de todos os dispositivos</button>
      }
    </section>
  `,
})
export class SettingsSecurityComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  @Output() busyChange = new EventEmitter<boolean>();
  readonly eye = LucideEye;
  readonly eyeOff = LucideEyeOff;
  readonly fields = [
    { id: 'current', label: 'Senha atual', autocomplete: 'current-password', revealLabel: 'senha atual' },
    { id: 'next', label: 'Nova senha', autocomplete: 'new-password', revealLabel: 'nova senha' },
    { id: 'confirmation', label: 'Confirmar nova senha', autocomplete: 'new-password', revealLabel: 'confirmação da senha' },
  ] as const;
  password = { current: '', next: '', confirmation: '' };
  visible = { current: false, next: false, confirmation: false };
  showPasswordForm = false;
  passwordError = '';
  sessions: OwnerDevice[] = [];
  sessionError = '';
  sessionNotice = '';
  loading = false;
  loadFailed = false;
  confirmAll = false;
  ending: string | null = null;
  busy = false;

  ngOnInit() { this.loadSessions(); }

  get passwordReady() {
    return !!this.password.current && this.password.current !== this.password.next
      && this.password.next.length >= 8 && this.password.next.length <= 128
      && this.password.next === this.password.confirmation;
  }

  openPassword() {
    this.showPasswordForm = true;
    this.focus('#settings-current');
  }

  cancelPassword() {
    this.showPasswordForm = false;
    this.passwordError = '';
    this.password = { current: '', next: '', confirmation: '' };
    this.visible = { current: false, next: false, confirmation: false };
    this.focus('[data-open-password]');
  }

  updatePassword() {
    if (this.busy || !this.passwordReady) return;
    this.passwordError = '';
    this.setBusy(true);
    this.auth.changePassword(this.password.current, this.password.next)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.setBusy(false))).subscribe({
        next: () => {
          this.cancelPassword();
          this.router.navigate(['/login'], { queryParams: { password: 'changed' } });
        },
        error: (error) => {
          this.passwordError = error.error?.error?.code === 'CURRENT_PASSWORD_INVALID' ? 'A senha atual não confere.'
            : error.error?.error?.code === 'PASSWORD_UNCHANGED' ? 'Escolha uma senha diferente da atual.'
            : error.status === 429 ? 'Aguarde antes de tentar novamente.' : 'Não foi possível alterar a senha. Tente novamente.';
        },
      });
  }

  loadSessions() {
    if (this.loading) return;
    this.loading = true;
    this.loadFailed = false;
    this.sessionError = '';
    this.auth.ownerSessions().pipe(takeUntilDestroyed(this.destroyRef), finalize(() => {
      this.loading = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: ({data}) => this.sessions = data,
      error: () => {
        this.loadFailed = true;
        this.sessionError = 'Não foi possível carregar as sessões.';
      },
    });
  }

  endDevice(id: string) {
    if (this.busy || this.ending !== id) return;
    this.sessionError = this.sessionNotice = '';
    this.setBusy(true);
    this.auth.endOwnerSession(id).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.setBusy(false))).subscribe({
      next: () => {
        this.ending = null;
        this.sessions = this.sessions.filter(session => session.id !== id);
        this.sessionNotice = 'Sessão encerrada.';
        this.focus('[data-open-all]');
      },
      error: () => this.sessionError = 'Não foi possível encerrar a sessão. Tente novamente.',
    });
  }

  askDevice(id: string) {
    this.ending = id;
    this.confirmAll = false;
    this.focus('[data-confirm-device]');
  }

  cancelDevice(id: string) {
    this.ending = null;
    this.focus(`[data-end-device="${id}"]`);
  }

  askAll(value: boolean) {
    this.confirmAll = value;
    this.ending = null;
    this.focus(value ? '[data-confirm-all]' : '[data-open-all]');
  }

  private focus(selector: string) {
    afterNextRender(() => this.element.nativeElement.querySelector<HTMLElement>(selector)?.focus(), { injector: this.injector });
  }

  endAll() {
    if (this.busy || !this.confirmAll) return;
    this.sessionError = '';
    this.setBusy(true);
    this.auth.logout(true).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.setBusy(false))).subscribe({
      next: () => this.router.navigate(['/login'], { queryParams: { session: 'all-ended' } }),
      error: () => this.sessionError = 'Não foi possível encerrar as sessões. Tente novamente.',
    });
  }

  deviceIcon(type: OwnerDevice['deviceType']) {
    return type === 'mobile' ? LucideSmartphone : type === 'tablet' ? LucideTablet : LucideMonitor;
  }

  deviceName(type: OwnerDevice['deviceType']) {
    return type === 'mobile' ? 'Celular' : type === 'tablet' ? 'Tablet' : type === 'desktop' ? 'Computador' : 'Dispositivo desconhecido';
  }

  private setBusy(value: boolean) {
    this.busy = value;
    this.busyChange.emit(value);
    this.cdr.markForCheck();
  }
}
