import { ApplicationConfig, isDevMode, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ownerSessionInterceptor } from './services/owner-session.interceptor';
import { routes } from './app.routes';
import { provideServiceWorker } from '@angular/service-worker';
import { of } from 'rxjs';
import { ownerPwaReady } from './services/pwa.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideServiceWorker('/pingochef-worker.js', {
      enabled: !isDevMode() && typeof window !== 'undefined' && window.isSecureContext
        && window.location.hostname !== 'admin.pingochef.com',
      // Migrate devices already controlled by the original worker on their next visit.
      registrationStrategy: () =>
        navigator.serviceWorker.controller?.scriptURL === new URL('/ngsw-worker.js', location.origin).href
          ? of(undefined) : ownerPwaReady,
      updateViaCache: 'none'
    }),
    provideHttpClient(withInterceptors([ownerSessionInterceptor]))
  ]
};
