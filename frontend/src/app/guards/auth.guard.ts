import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { catchError, map, of } from 'rxjs';
import { isTemporarySessionError, OwnerSessionState } from '../services/owner-session-state.service';

export const authGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const session = inject(OwnerSessionState);

  return authService.restore().pipe(
    map(({ data }) => {
      if (data?.provisioningRequired) return router.createUrlTree(['/complete-registration']);
      if (!data?.accountActive) return router.createUrlTree(['/login'], { queryParams: { account: 'unavailable' } });
      return true;
    }),
    catchError(error => {
      if (isTemporarySessionError(error)) {
        session.pendingUrl = state.url;
        session.reconnecting.set(true);
        return of(false);
      }
      return of(router.createUrlTree(['/login'], { queryParams: { session: error.status === 401 ? 'expired' : 'unavailable' } }));
    })
  );
};
