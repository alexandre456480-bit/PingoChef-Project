import { ApplicationConfig, isDevMode, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ownerSessionInterceptor } from './services/owner-session.interceptor';
import { routes } from './app.routes';
import { provideServiceWorker } from '@angular/service-worker';
import { ownerPwaReady } from './services/pwa.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideServiceWorker('/ngsw-worker.js', {
      enabled: !isDevMode() && typeof window !== 'undefined' && window.isSecureContext
        && window.location.hostname !== 'admin.pingochef.com',
      registrationStrategy: () => ownerPwaReady,
      updateViaCache: 'none'
    }),
    provideHttpClient(withInterceptors([ownerSessionInterceptor]))
  ]
};
