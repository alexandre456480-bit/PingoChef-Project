import { Injectable, signal } from '@angular/core';

export function isTemporarySessionError(error: { status?: number }): boolean {
  return error.status === 0 || error.status === 408 || error.status === 429 || (error.status ?? 0) >= 500;
}

@Injectable({ providedIn: 'root' })
export class OwnerSessionState {
  usageVersion=signal(0);
  sessionExpired=signal(false);
  reconnecting = signal(false);
  pendingUrl: string | null = null;
  generation = 0;
  csrfToken = signal<string | null>(null);
  currentUser = signal<any>(null);
  currentBusiness = signal<any>(null);
  account = signal<any>(null);
  accept(data: any): void {
    if (this.reconnecting() || this.csrfToken() !== (data.csrfToken || null)) this.generation++;
    this.reconnecting.set(false);
    this.sessionExpired.set(false);
    this.csrfToken.set(data.csrfToken || null);
    this.currentUser.set(data.user || null);
    this.currentBusiness.set(data.business || null);
    this.account.set(data);
  }
  clear(): void {
    this.generation++;
    this.pendingUrl = null;
    this.reconnecting.set(false);
    this.csrfToken.set(null); this.currentUser.set(null); this.currentBusiness.set(null); this.account.set(null);
  }
}
