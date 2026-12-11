import { DOCUMENT } from '@angular/common';
import { AfterViewInit, ChangeDetectorRef, Component, DestroyRef, ElementRef, EventEmitter, Injector, OnInit, Output, ViewChild, ViewEncapsulation, afterNextRender, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { LucideArrowLeft, LucideCircleHelp, LucideCreditCard, LucideDatabase,
  LucideDynamicIcon, LucideLogOut, LucideSettings, LucideShield, LucideSlidersHorizontal, LucideUserRound, LucideX } from '@lucide/angular';
import { finalize } from 'rxjs';
import { version } from '../../../../../../package.json';
import { DialogFocusDirective } from '../../../../components/dialog-focus.directive';
import { AuthService } from '../../../../services/auth.service';
import { PanelAppearanceService } from '../../../../services/panel-appearance.service';
import { ownerInitials } from './settings-contact';
import { SettingsManageComponent } from './settings-manage.component';
import { SettingsPlanComponent } from './settings-plan.component';
import { SettingsPreferencesComponent } from './settings-preferences.component';
import { SettingsPrivacyComponent } from './settings-privacy.component';
import { SettingsProfileComponent } from './settings-profile.component';
import { SettingsSecurityComponent } from './settings-security.component';
import { SettingsSupportComponent } from './settings-support.component';

const sections = [
  { id: 'profile', label: 'Minha conta', icon: LucideUserRound },
  { id: 'plan', label: 'Plano e assinatura', icon: LucideCreditCard },
  { id: 'preferences', label: 'Preferências', icon: LucideSlidersHorizontal },
  { id: 'security', label: 'Segurança', icon: LucideShield },
  { id: 'privacy', label: 'Dados e privacidade', icon: LucideDatabase },
  { id: 'support', label: 'Central de ajuda', icon: LucideCircleHelp },
  { id: 'manage', label: 'Gerenciar conta', icon: LucideSettings },
] as const;
type SectionId = (typeof sections)[number]['id'];

@Component({
  selector: 'app-owner-settings',
  imports: [DialogFocusDirective, LucideDynamicIcon, SettingsProfileComponent, SettingsPlanComponent,
    SettingsPreferencesComponent, SettingsSecurityComponent, SettingsPrivacyComponent,
    SettingsSupportComponent, SettingsManageComponent],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.css',
})
export class SettingsComponent implements OnInit, AfterViewInit {
  readonly appearance = inject(PanelAppearanceService);
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly injector = inject(Injector);
  @Output() close = new EventEmitter<void>();
  @Output() tutorialOpen = new EventEmitter<void>();
  @Output() companyOpen = new EventEmitter<void>();
  @ViewChild('content') private content?: ElementRef<HTMLElement>;
  @ViewChild('navigation') private navigation?: ElementRef<HTMLElement>;
  @ViewChild('backdrop') private backdrop?: ElementRef<HTMLElement>;
  @ViewChild('dialog') private dialog?: ElementRef<HTMLElement>;
  readonly sections = sections;
  readonly appVersion = version;
  readonly icons = { close: LucideX, back: LucideArrowLeft, logout: LucideLogOut };
  readonly initials = ownerInitials;
  active: (typeof sections)[number] = sections[0];
  mobileDetail = false;
  private mobileScroll = 0;
  private mobileEntry: SectionId = 'profile';
  busy = false;
  loading = false;
  refreshError = false;
  logoutError = '';

  ngOnInit() { this.refresh(); }

  ngAfterViewInit() {
    const viewport = this.document.defaultView?.visualViewport;
    const backdrop = this.backdrop?.nativeElement;
    if (!viewport || !backdrop) return;
    const update = () => {
      backdrop.style.setProperty('--settings-viewport-height', `${viewport.height}px`);
      backdrop.style.setProperty('--settings-viewport-top', `${viewport.offsetTop}px`);
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    this.destroyRef.onDestroy(() => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    });
  }

  refresh() {
    if (this.loading) return;
    this.loading = true;
    this.refreshError = false;
    this.auth.restore().pipe(takeUntilDestroyed(this.destroyRef), finalize(() => {
      this.loading = false;
      this.cdr.markForCheck();
    })).subscribe({
      error: (error) => {
        if (error.status === 401) this.router.navigate(['/login'], { queryParams: { session: 'expired' } });
        else this.refreshError = true;
      },
    });
  }

  select(id: SectionId) {
    if (this.busy) return;
    if (!this.mobileDetail) {
      this.mobileScroll = this.navigation?.nativeElement.scrollTop ?? 0;
      this.mobileEntry = id;
    }
    this.active = sections.find(item => item.id === id)!;
    this.mobileDetail = true;
    this.dialog?.nativeElement.focus({ preventScroll: true });
    afterNextRender(() => {
      const element = this.content?.nativeElement;
      if (!element) return;
      element.scrollTop = 0;
      element.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    }, { injector: this.injector });
  }

  back() {
    if (this.busy) return;
    this.mobileDetail = false;
    this.active = sections[0];
    this.dialog?.nativeElement.focus({ preventScroll: true });
    afterNextRender(() => {
      const element = this.navigation?.nativeElement;
      if (!element) return;
      element.scrollTop = this.mobileScroll;
      element.querySelector<HTMLElement>(`[data-settings-section="${this.mobileEntry}"]`)?.focus({ preventScroll: true });
    }, { injector: this.injector });
  }

  escape() {
    if (this.busy) return;
    if (this.mobileDetail && this.document.defaultView?.matchMedia('(max-width: 720px)').matches) this.back();
    else this.close.emit();
  }

  compare() {
    this.close.emit();
    this.router.navigate(['/plans']);
  }

  logout() {
    if (this.busy) return;
    this.busy = true;
    this.logoutError = '';
    this.auth.logout().pipe(takeUntilDestroyed(this.destroyRef), finalize(() => {
      this.busy = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: () => this.router.navigate(['/login'], { queryParams: { session: 'ended' } }),
      error: () => this.logoutError = 'Não foi possível encerrar a sessão. Tente novamente.',
    });
  }
}
