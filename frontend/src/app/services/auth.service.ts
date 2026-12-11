import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, catchError, defer, finalize, shareReplay, switchMap, tap, throwError } from 'rxjs';
import { API_BASE_URL } from '../constants/api';
import { ImagePayloadService } from './image-payload.service';
import { OwnerSessionState } from './owner-session-state.service';

export interface RegisterRequest {
  email: string; password: string; fullName: string; businessName: string; slug: string;
  invitationCode?: string; phone?: string; planCode?: 'FREE' | 'BASIC' | 'MEDIUM' | 'PRO';
  intentId?: string; termsAccepted?: true;
}
export interface LoginRequest { email: string; password: string; rememberDevice?: boolean }

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly apiUrl = `${API_BASE_URL}/auth`;
  private readonly businessApiUrl = `${API_BASE_URL}/business`;
  readonly currentUser;
  readonly currentBusiness;
  readonly account;
  private restoreRequest?: Observable<any>;

  constructor(private readonly http: HttpClient, private readonly state: OwnerSessionState, private readonly imagePayload: ImagePayloadService) {
    this.currentUser = state.currentUser; this.currentBusiness = state.currentBusiness; this.account = state.account;
  }
  register(data: RegisterRequest): Observable<any> {
    const { invitationCode, ...body } = data;
    return this.http.post(`${this.apiUrl}/register`, { ...body, ...(invitationCode?.trim() ? { invitationCode: invitationCode.trim() } : {}) });
  }
  registrationStatus() {
    return this.http.get<{ data: { privateBeta: boolean } }>(`${this.apiUrl}/registration-status`);
  }
  validateInvitation(code: string) {
    return this.http.post<{ data: { valid: boolean } }>(`${this.apiUrl}/invites/validate`, { code });
  }
  login(data: LoginRequest): Observable<any> {
    this.removeLegacyStorage();
    return this.http.post(`${this.apiUrl}/login`, data).pipe(tap((res: any) => this.state.accept(res.data)));
  }
  restore(): Observable<any> {
    if (!this.restoreRequest) {
      const generation = this.state.generation;
      this.restoreRequest = defer(() => {
        // Read once for an optional, bounded server-authorized transition. Never store a new token.
        let oldToken: string | null = null;
        try { oldToken = localStorage.getItem('access_token'); } catch { /* Storage may be unavailable. */ }
        this.removeLegacyStorage();
        return this.http.get(`${this.apiUrl}/me`, { timeout: 12_000 }).pipe(catchError(error => {
          if (error.status === 401 && oldToken) return this.http.post(`${this.apiUrl}/migrate-session`, {}, {
            timeout: 12_000,
            headers: new HttpHeaders({ Authorization: `Bearer ${oldToken}` })
          }).pipe(catchError(migrationError => throwError(() =>
            [401, 410].includes(migrationError.status) ? error : migrationError
          )));
          return throwError(() => error);
        }));
      }).pipe(tap((res: any) => {
        if (this.state.generation === generation) this.state.accept(res.data);
      }), finalize(() => { this.restoreRequest = undefined; }),
        shareReplay({ bufferSize: 1, refCount: false }));
    }
    return this.restoreRequest;
  }
  private removeLegacyStorage(): void {
    try {
      for (const name of ['access_token', 'refresh_token', 'user_data', 'business_data']) localStorage.removeItem(name);
    } catch { /* Authentication does not depend on browser storage. */ }
  }
  getBusiness(): Observable<any> {
    return this.http.get(this.businessApiUrl).pipe(tap((res: any) => this.currentBusiness.set(res.data)));
  }
  publishBusinessMenu(): Observable<any> { return this.changeMenuPublication('publish'); }
  unpublishBusinessMenu(): Observable<any> { return this.changeMenuPublication('unpublish'); }
  private changeMenuPublication(action: 'publish' | 'unpublish') {
    return this.http.post<{ success: boolean; data: { published: boolean } }>(`${this.businessApiUrl}/${action}`, {}).pipe(
      tap(response => {
        const published = response.data?.published;
        if (response.success && typeof published === 'boolean') {
          this.account.update(account => account ? {
            ...account,
            isPublished: published,
            ...(published ? { hasUnpublishedChanges: false, publicationBlockedByPlan: false } : {}),
          } : account);
        }
      }),
    );
  }
  updateBusiness(data: any): Observable<any> {
    return this.imagePayload.prepare(data).pipe(switchMap(prepared => this.http.put(this.businessApiUrl, prepared)), tap((res: any) => this.currentBusiness.set(res.data)));
  }
  logout(all = false): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/${all ? 'logout-all' : 'logout'}`, {}).pipe(tap(() => {
      this.state.clear(); this.removeLegacyStorage();
    }));
  }
  isAuthenticated(): boolean { return Boolean(this.currentUser()); }
  forgotPassword(email: string) { return this.http.post(`${this.apiUrl}/forgot-password`, { email }); }
  recoverySession() {
    return this.http.get(`${this.apiUrl}/recovery-session`).pipe(tap((res: any) => this.state.csrfToken.set(res.data.csrfToken)));
  }
  resetPassword(password: string) {
    return this.http.post(`${this.apiUrl}/reset-password`, { password }).pipe(tap(() => this.state.clear()));
  }
  changePassword(currentPassword:string,password:string){
    return this.http.post(`${this.apiUrl}/change-password`,{currentPassword,password}).pipe(tap(()=>this.state.clear()));
  }
  updateProfile(fullName: string) {
    return this.http.patch<{ data: { name: string } }>(`${this.apiUrl}/profile`, { fullName }).pipe(
      tap(({data}) => {
        this.currentUser.update(user => user ? { ...user, name: data.name } : user);
        this.account.update(account => account?.user ? { ...account, user: { ...account.user, name: data.name } } : account);
      }),
    );
  }
  ownerSessions() {
    return this.http.get<{ data: OwnerDevice[] }>(`${this.apiUrl}/sessions`);
  }
  endOwnerSession(id: string) {
    return this.http.delete(`${this.apiUrl}/sessions/${encodeURIComponent(id)}`);
  }
  ownerDeletionPolicy() {
    return this.http.get<{ data: { retentionDays: number } }>(`${this.apiUrl}/deletion-policy`);
  }
  deleteAccount(currentPassword:string,confirmBusinessId:string,confirmation:string){
    return this.http.post<{ data: { scheduledAt: string } }>(
      `${this.apiUrl}/delete-account`, {currentPassword,confirmBusinessId,confirmation},
    ).pipe(tap(()=>this.state.clear()));
  }
  completeRegistration(data: Omit<RegisterRequest, 'email' | 'password' | 'invitationCode'>) {
    return this.http.post(`${this.apiUrl}/complete-registration`, data).pipe(tap((res: any) => {
      this.currentBusiness.set(res.data.business); this.account.set(res.data);
    }));
  }
}

export interface OwnerDevice {
  id: string;
  current: boolean;
  createdAt: string;
  lastActiveAt: string;
  deviceType: 'desktop' | 'mobile' | 'tablet' | null;
  browser: string | null;
  operatingSystem: string | null;
}
