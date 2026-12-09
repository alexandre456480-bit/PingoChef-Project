import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { OwnerSessionState } from './owner-session-state.service';
import { ownerSessionInterceptor } from './owner-session.interceptor';
import { ImagePayloadService, payloadBytes, MAX_SAVE_BYTES } from './image-payload.service';

describe('Owner cookie session', () => {
  let auth: AuthService; let http: HttpTestingController; let state: OwnerSessionState;
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({providers:[provideHttpClient(withInterceptors([ownerSessionInterceptor])),provideHttpClientTesting()]});
    auth=TestBed.inject(AuthService);http=TestBed.inject(HttpTestingController);state=TestBed.inject(OwnerSessionState);
  });
  afterEach(()=>{http.verify();localStorage.clear();});
  it('optimizes legacy company images before saving a color change', async () => {
    const image = 'data:image/png;base64,' + 'A'.repeat(3_000_000);
    const optimized = 'data:image/webp;base64,AAAA';
    vi.spyOn(TestBed.inject(ImagePayloadService), 'optimizeImage').mockResolvedValue(optimized);
    auth.updateBusiness({ name: 'Restaurante', slug: 'restaurante', logo_url: image, welcome_bg_image: image, welcome_bg_color: '#FFFFFF' }).subscribe();
    const write = await vi.waitFor(() => http.expectOne('/api/v1/business'));
    expect(payloadBytes(write.request.body)).toBeLessThan(MAX_SAVE_BYTES);
    expect(write.request.body).toMatchObject({ logo_url: optimized, welcome_bg_image: optimized, welcome_bg_color: '#FFFFFF' });
    write.flush({ success: true, data: write.request.body });
    expect(auth.currentBusiness().welcome_bg_color).toBe('#FFFFFF');
  });
  it('login stores only memory state and uses credentials cookie',()=>{
    auth.login({email:'owner@example.test',password:'test-password'}).subscribe();
    const login=http.expectOne('/api/v1/auth/login');expect(login.request.withCredentials).toBe(true);
    login.flush({success:true,data:{user:{id:'owner'},business:{id:'business'},csrfToken:'csrf'}});
    expect(auth.currentUser()?.id).toBe('owner');expect(localStorage.getItem('access_token')).toBeNull();
    auth.publishBusinessMenu().subscribe();const publish=http.expectOne('/api/v1/business/publish');
    expect(publish.request.headers.get('X-CSRF-Token')).toBe('csrf');expect(publish.request.headers.has('Authorization')).toBe(false);
    publish.flush({success:true});
  });
  it('reload restores /me and shares one in-flight request',()=>{
    auth.restore().subscribe();auth.restore().subscribe();const me=http.expectOne('/api/v1/auth/me');
    expect(me.request.withCredentials).toBe(true);
    me.flush({success:true,data:{user:{id:'owner'},csrfToken:'csrf'}});expect(state.csrfToken()).toBe('csrf');
  });
  it('keeps owner state on an outage and ignores an old 401 after reconnection', () => {
    state.accept({ user: { id: 'owner' }, csrfToken: 'csrf' });
    const client = TestBed.inject(HttpClient);
    client.get('/api/v1/items').subscribe({ error: () => undefined });
    const delayed = http.expectOne('/api/v1/items');
    auth.getBusiness().subscribe({ error: () => undefined });
    http.expectOne('/api/v1/business').error(new ProgressEvent('error'));
    expect(state.reconnecting()).toBe(true);
    expect(state.currentUser()?.id).toBe('owner');
    auth.restore().subscribe();
    http.expectOne('/api/v1/auth/me').flush({ data: { user: { id: 'owner' }, csrfToken: 'csrf' } });
    delayed.flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(state.reconnecting()).toBe(false);
    expect(state.sessionExpired()).toBe(false);
    expect(state.currentUser()?.id).toBe('owner');
  });
  it('legacy import is attempted once and removes old tokens even when migration is closed',()=>{
    localStorage.setItem('access_token','legacy-access');localStorage.setItem('refresh_token','legacy-refresh');
    let failureStatus = 0;
    auth.restore().subscribe({error:error=>{failureStatus=error.status;}});
    const me=http.expectOne('/api/v1/auth/me');expect(localStorage.getItem('access_token')).toBeNull();
    expect(localStorage.getItem('refresh_token')).toBeNull();me.flush({}, {status:401,statusText:'Unauthorized'});
    const migration=http.expectOne('/api/v1/auth/migrate-session');expect(migration.request.headers.get('Authorization')).toBe('Bearer legacy-access');
    expect(migration.request.body).toEqual({});migration.flush({}, {status:410,statusText:'Gone'});
    expect(failureStatus).toBe(401);
    auth.restore().subscribe({error:()=>{}});http.expectOne('/api/v1/auth/me').flush({}, {status:401,statusText:'Unauthorized'});
    http.expectNone('/api/v1/auth/migrate-session');
  });
  it('public, admin and Mux requests never receive owner CSRF or credential flags',()=>{
    state.csrfToken.set('csrf');const client=TestBed.inject(HttpClient);
    for(const path of ['/api/v1/public/menus/test','/api/v1/admin/auth/login','https://uploads.example.test/mux','https://evil.test/api/v1/items']){
      client.post(path,{}).subscribe();const req=http.expectOne(path);expect(req.request.headers.has('X-CSRF-Token')).toBe(false);
      expect(req.request.withCredentials).toBe(false);req.flush({});
    }
  });
  it('logout revokes server session before clearing memory',()=>{
    state.accept({user:{id:'owner'},csrfToken:'csrf'});auth.logout(true).subscribe();
    const logout=http.expectOne('/api/v1/auth/logout-all');expect(auth.currentUser()).not.toBeNull();
    expect(logout.request.headers.get('X-CSRF-Token')).toBe('csrf');logout.flush(null,{status:204,statusText:'No Content'});
    expect(auth.currentUser()).toBeNull();expect(state.csrfToken()).toBeNull();
  });
});
