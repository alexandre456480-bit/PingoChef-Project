import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate } from '@angular/service-worker';
import { ReplaySubject } from 'rxjs';

export const ownerPwaReady = new ReplaySubject<void>(1);

interface InstallPrompt extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

@Injectable({ providedIn: 'root' })
export class PwaService {
  private readonly document = inject(DOCUMENT);
  private readonly updates = inject(SwUpdate, { optional: true });
  readonly standalone = signal(false);
  readonly installPrompt = signal<InstallPrompt | null>(null);
  readonly iosInstall = signal(false);
  readonly offline = signal(false);
  readonly update = signal<'ready' | 'recovery' | null>(null);
  readonly updateDismissed = signal(false);
  private lastCheck = 0;

  constructor() {
    const destroyRef = inject(DestroyRef);
    this.updates?.versionUpdates.pipe(takeUntilDestroyed(destroyRef)).subscribe(event => {
      if (event.type === 'VERSION_READY') {
        this.update.set('ready');
        this.updateDismissed.set(false);
      }
      // Failed installations leave the active version in use.
    });
    this.updates?.unrecoverable.pipe(takeUntilDestroyed(destroyRef)).subscribe(() => {
      this.update.set('recovery');
      this.updateDismissed.set(false);
    });
  }

  connectDashboard(): () => void {
    const win = this.document.defaultView;
    if (!win || !this.updates?.isEnabled) return () => {};
    this.updateDismissed.set(false);
    const { navigator } = win;
    const events = new AbortController();
    const options = { signal: events.signal };
    const display = win.matchMedia('(display-mode: standalone)');
    const syncDisplay = () => this.standalone.set(display.matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true);
    syncDisplay();
    display.addEventListener('change', syncDisplay, options);

    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const iosVersion = /(?:CPU (?:iPhone )?OS|iPhone OS) (\d+)[_\.](\d+)/.exec(navigator.userAgent);
    const thirdPartyInstall = !iosVersion || Number(iosVersion[1]) > 16 ||
      (Number(iosVersion[1]) === 16 && Number(iosVersion[2]) >= 4);
    const safari = /Version\/[\d.]+.*Safari\//.test(navigator.userAgent) &&
      !/CriOS|FxiOS|EdgiOS|OPiOS/.test(navigator.userAgent);
    this.iosInstall.set(ios && (safari || (thirdPartyInstall && /CriOS|FxiOS|EdgiOS/.test(navigator.userAgent))));

    win.addEventListener('beforeinstallprompt', event => {
      event.preventDefault();
      this.installPrompt.set(event as InstallPrompt);
    }, options);
    win.addEventListener('appinstalled', () => {
      this.installPrompt.set(null);
      this.iosInstall.set(false);
      syncDisplay();
    }, options);

    const syncNetwork = () => this.offline.set(!navigator.onLine);
    syncNetwork();
    win.addEventListener('online', syncNetwork, options);
    win.addEventListener('offline', syncNetwork, options);
    this.document.addEventListener('visibilitychange', () => {
      if (this.document.visibilityState === 'visible') this.checkForUpdate();
    }, options);
    navigator.serviceWorker.addEventListener('controllerchange', () => this.checkForUpdate(), options);

    const links = [
      { rel: 'manifest', href: '/manifest.webmanifest' },
      { rel: 'apple-touch-icon', href: '/icons/pwa/pingochef-apple-180.png' }
    ].map(attributes => {
      const link = Object.assign(this.document.createElement('link'), attributes);
      this.document.head.append(link);
      return link;
    });
    ownerPwaReady.next();
    this.checkForUpdate();
    return () => {
      events.abort();
      links.forEach(link => link.remove());
      this.installPrompt.set(null);
    };
  }

  async install(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
    const prompt = this.installPrompt();
    if (!prompt) return 'unavailable';
    this.installPrompt.set(null);
    try {
      return (await prompt.prompt()).outcome;
    } catch {
      return 'unavailable';
    }
  }

  private checkForUpdate(): void {
    const win = this.document.defaultView;
    if (!win?.navigator.onLine || this.document.visibilityState !== 'visible'
      || !win.navigator.serviceWorker.controller || Date.now() - this.lastCheck < 30 * 60_000) return;
    this.lastCheck = Date.now();
    void this.updates?.checkForUpdate().catch(() => {});
  }

  reload(): void {
    if (this.update() === 'recovery') {
      const url = new URL(this.document.location.href);
      url.searchParams.set('ngsw-bypass', '1');
      this.document.location.replace(url);
      return;
    }
    this.document.location.reload();
  }
}
