import { Component, effect, inject, signal, DestroyRef, Injector } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { DOCUMENT } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MenuFontsService } from './services/menu-fonts.service';
import { updateInstitutionalMetadata } from './institutional-metadata';
import { AuthService } from './services/auth.service';
import { isTemporarySessionError, OwnerSessionState } from './services/owner-session-state.service';
import { finalize, take } from 'rxjs';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('frontend');
  protected readonly session = inject(OwnerSessionState);
  protected readonly checkingConnection = signal(false);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    effect(onCleanup => {
      if (!this.session.reconnecting()) return;
      const retries = [1_000, 5_000, 15_000, 48_000].map(delay =>
        setTimeout(() => this.retryConnection(), delay));
      onCleanup(() => retries.forEach(timer => clearTimeout(timer)));
    });
    const fonts = inject(MenuFontsService);
    const document = inject(DOCUMENT);
    const isPublic = (url: string) => /^\/(m|c|q)\//.test(url);
    fonts.platform(isPublic(document.location.pathname));
    inject(Router).events.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe(event => {
      if (event instanceof NavigationEnd) {
        fonts.platform(isPublic(event.urlAfterRedirects));
        updateInstitutionalMetadata(document, event.urlAfterRedirects);
      }
    });
  }

  protected retryConnection(): void {
    if (!this.session.reconnecting() || this.checkingConnection()) return;
    const pendingUrl = this.session.pendingUrl;
    const generation = this.session.generation;
    this.checkingConnection.set(true);
    this.injector.get(AuthService).restore().pipe(take(1), takeUntilDestroyed(this.destroyRef),
      finalize(() => this.checkingConnection.set(false))).subscribe({
      next: response => {
        if (this.session.reconnecting()) return;
        this.session.pendingUrl = null;
        if (response.data?.provisioningRequired) void this.router.navigate(['/complete-registration']);
        else if (!response.data?.accountActive) {
          this.session.clear();
          void this.router.navigate(['/login'], { queryParams: { account: 'unavailable' } });
        } else if (pendingUrl) void this.router.navigateByUrl(pendingUrl);
      },
      error: error => {
        if (this.session.generation !== generation || isTemporarySessionError(error)) return;
        if (error.status === 401 || error.status === 403) {
          this.session.clear();
          void this.router.navigate(['/login'], { queryParams: { session: 'expired' } });
        }
      }
    });
  }
}
