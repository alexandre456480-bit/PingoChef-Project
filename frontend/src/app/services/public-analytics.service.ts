import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_BASE_URL } from '../constants/api';
import { Subscription } from 'rxjs';
import { PublicPrivacyService } from './public-privacy.service';

export type PublicAnalyticsEvent =
  | 'MENU_VIEW'
  | 'CATEGORY_VIEW'
  | 'PRODUCT_VIEW'
  | 'VIDEO_PLAY'
  | 'VIDEO_25'
  | 'VIDEO_50'
  | 'VIDEO_100'
  | 'QR_ENTRY'
  | 'SUGGESTION_SHOWN'
  | 'SUGGESTION_ACCEPT'
  | 'ORDER_CLICK';
type Source = 'direct' | 'qr' | 'instagram' | 'facebook' | 'google' | 'whatsapp' | 'other';
interface EventData {
  id: string;
  eventName: PublicAnalyticsEvent;
  itemId?: string;
  categoryId?: string;
  mediaId?: string;
  playId?: string;
}
interface Page {
  slug: string;
  visitorId: string;
  pageId: string;
  source: Source;
  qrId?: string;
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable({ providedIn: 'root' })
export class PublicAnalyticsService {
  private http = inject(HttpClient);
  private privacy = inject(PublicPrivacyService);
  private page?: Page;
  private queue: EventData[] = [];
  private seen = new Set<string>();
  private timer?: ReturnType<typeof setTimeout>;
  private request?: Subscription;
  private transport?: AbortController;
  private inFlight = false;
  private blockedUntil = 0;
  private readonly onPageHide = () => this.flush(true);
  private readonly onVisibility = () => {
    if (document.visibilityState === 'hidden') this.flush(true);
  };
  startPage(
    slug: string,
    params: Record<string, string | null> = {},
    referrer = document.referrer,
    recordEntry = true,
  ) {
    this.stop();
    if (!this.privacy.allows(slug)) return;
    window.addEventListener('pagehide', this.onPageHide);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.transport = new AbortController();
    this.blockedUntil = 0;
    let visitorId: string = crypto.randomUUID();
    const storageKey = 'pc_analytics_session:' + slug;
    try {
      sessionStorage.removeItem('pc_analytics_session');
      const saved = sessionStorage.getItem(storageKey);
      if (saved && UUID.test(saved)) visitorId = saved;
      sessionStorage.setItem(storageKey, visitorId);
    } catch {}
    const source = recordEntry ? this.source(params, referrer) : 'direct';
    const qrId =
      source === 'qr' && params['qr'] && UUID.test(params['qr']) ? params['qr'] : undefined;
    this.page = { slug, visitorId, pageId: crypto.randomUUID(), source, ...(qrId ? { qrId } : {}) };
    if (recordEntry) {
      this.record(slug, 'MENU_VIEW');
      if (source === 'qr') this.record(slug, 'QR_ENTRY');
    }
  }
  private source(params: Record<string, string | null>, referrer: string): Source {
    const declared = (params['source'] || params['utm_source'] || '').toLowerCase();
    if (['direct', 'qr', 'instagram', 'facebook', 'google', 'whatsapp', 'other'].includes(declared))
      return declared as Source;
    if (params['qr']) return 'qr';
    try {
      const hostname = new URL(referrer).hostname.toLowerCase();
      if (hostname === location.hostname) return 'direct';
      if (hostname === 'instagram.com' || hostname.endsWith('.instagram.com')) return 'instagram';
      if (hostname === 'facebook.com' || hostname.endsWith('.facebook.com')) return 'facebook';
      if (/^(www\.)?google\.[a-z.]+$/.test(hostname)) return 'google';
      if (hostname === 'wa.me' || hostname === 'whatsapp.com' || hostname.endsWith('.whatsapp.com'))
        return 'whatsapp';
      return 'other';
    } catch {
      return 'direct';
    }
  }
  record(
    slug: string | null,
    eventName: PublicAnalyticsEvent,
    fields: Omit<EventData, 'id' | 'eventName'> = {},
  ) {
    if (!this.page || slug !== this.page.slug || !this.privacy.allows(slug) || Date.now() < this.blockedUntil) return;
    const key = [eventName, fields.itemId || fields.categoryId || '', fields.playId || ''].join(
      ':',
    );
    if (this.seen.has(key) || this.seen.size >= 1000) return;
    this.seen.add(key);
    if (this.queue.length >= 100) return;
    this.queue.push({ id: crypto.randomUUID(), eventName, ...fields });
    if (!this.timer) this.timer = setTimeout(() => this.flush(), 700);
  }
  flush(keepalive = false) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    if (!this.page || !this.privacy.allows(this.page.slug) || !this.queue.length || (this.inFlight && !keepalive)) return;
    const page = this.page,
      events = this.queue.splice(0, 20);
    const url = `${API_BASE_URL}/public/menu/${encodeURIComponent(page.slug)}/events`;
    const { slug: _slug, ...identity } = page;
    const batch = { ...identity, events };
    if (keepalive) {
      void fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(batch),
        keepalive: true,
        credentials: 'same-origin',
        signal: this.transport?.signal,
      }).catch(() => {});
      if (this.queue.length) this.flush(true);
      return;
    }
    this.inFlight = true;
    // Retry the same IDs only once for network/5xx failures; never retry a refused or rate-limited batch.
    const send = (retry: boolean) =>
      this.request = this.http.post(url, batch, { credentials: 'same-origin' }).subscribe({
        next: () => complete(),
        error: (error) => {
          if (
            retry &&
            (error.status === 0 || error.status >= 500) &&
            this.page?.pageId === page.pageId && this.privacy.allows(page.slug)
          ) {
            send(false);
            return;
          }
          if (error.status === 429) {
            this.blockedUntil = Date.now() + 60_000;
            this.queue = [];
          }
          complete();
        },
      });
    const complete = () => {
      this.inFlight = false;
      if (this.queue.length && this.page && !this.timer)
        this.timer = setTimeout(() => this.flush(), 700);
    };
    send(true);
  }
  endPage() {
    this.flush(true);
    this.reset();
  }
  stop() {
    this.transport?.abort();
    this.reset();
  }
  forget(slug: string) {
    this.stop();
    try {
      sessionStorage.removeItem('pc_analytics_session');
      sessionStorage.removeItem('pc_analytics_session:' + slug);
    } catch {}
  }
  private reset() {
    window.removeEventListener('pagehide', this.onPageHide);
    document.removeEventListener('visibilitychange', this.onVisibility);
    clearTimeout(this.timer);
    this.timer = undefined;
    this.request?.unsubscribe();
    this.inFlight = false;
    this.page = undefined;
    this.queue = [];
    this.seen.clear();
  }
}
