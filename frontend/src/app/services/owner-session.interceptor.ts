import { DOCUMENT } from '@angular/common';
import { inject } from '@angular/core';
import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { catchError, throwError, tap } from 'rxjs';
import { API_BASE_URL } from '../constants/api';
import { isTemporarySessionError, OwnerSessionState } from './owner-session-state.service';

export const ownerSessionInterceptor: HttpInterceptorFn = (request, next) => {
  const document = inject(DOCUMENT);
  const base = new URL(API_BASE_URL + '/', document.baseURI);
  const url = new URL(request.url, document.baseURI);
  const path = url.pathname.slice(base.pathname.length);
  const ownerRequest = url.origin === base.origin && url.pathname.startsWith(base.pathname)
    && !/^(admin|public|webhooks|internal|health)(\/|$)/.test(path);
  if (!ownerRequest) return next(request);
  const state = inject(OwnerSessionState);
  const csrf = state.csrfToken();
  const hadSession=Boolean(state.currentUser());
  const generation = state.generation;
  const sessionRequest = !path.startsWith('auth/') ||
    /^auth\/(me|profile|sessions(?:\/[^/]+)?|deletion-policy|change-password|delete-account|logout(?:-all)?|complete-registration)$/.test(path);
  let headers = request.headers;
  if (csrf && !['GET', 'HEAD', 'OPTIONS'].includes(request.method)) headers = headers.set('X-CSRF-Token', csrf);
  return next(request.clone({ withCredentials: true, headers })).pipe(tap(event=>{
    if(event instanceof HttpResponse && !['GET','HEAD','OPTIONS'].includes(request.method) && (/^(items|categories|business|design)(\/|$)/.test(path) || /^menu-transfer\/[\w-]+\/apply$/.test(path)))state.usageVersion.update(v=>v+1);
  }),catchError(error => {
    if (error instanceof HttpErrorResponse && generation === state.generation && hadSession && sessionRequest) {
      const code = error.error?.error?.code;
      if ((error.status === 401 && !['INVALID_CREDENTIALS', 'REAUTHENTICATION_REQUIRED'].includes(code)) ||
          (error.status === 403 && ['ACCOUNT_NOT_ACTIVE', 'WRONG_LOGIN_AREA', 'BUSINESS_NOT_FOUND'].includes(code))) {
        state.clear();
        state.sessionExpired.set(true);
      } else if (isTemporarySessionError(error) && (error.status !== 429 || path === 'auth/me')) {
        state.reconnecting.set(true);
      }
    }
    return throwError(() => error);
  }));
};
