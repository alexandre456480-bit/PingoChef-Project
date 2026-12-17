import { DestroyRef, Injectable, NgZone, inject, signal } from '@angular/core';
import { API_BASE_URL } from '../../constants/api';

type EventName = 'page_view' | 'unique_visitor' | 'cta_click' | 'scroll_depth' |
  'form_view' | 'form_start' | 'form_complete' | 'whatsapp_click' | 'engagement_time';
type TrackingEvent = { name: EventName; detail: string; seq: number; value: number };
const preferenceKey = 'pingo-conversion-consent-v1';
const visitorKey = 'pingo-conversion-visitor-v1';
const utmKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

@Injectable()
export class ConversionTracking {
  private readonly zone = inject(NgZone);
  private readonly destroy = inject(DestroyRef);
  readonly preference = signal<'accepted' | 'declined' | null>(null);
  readonly available = signal(false);
  private session = '';
  private visitor = '';
  private sequence = 0;
  private queue: TrackingEvent[] = [];
  private readonly seen = new Set<string>();
  private timer?: ReturnType<typeof setTimeout>;
  private lastActive = 0;
  private accountedAt = 0;
  private engagedMs = 0;
  private sentSeconds = 0;
  private form?: HTMLElement;

  start(form: HTMLElement): void {
    this.form = form;
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.globalPrivacyControl || nav.doNotTrack === '1' || !crypto.randomUUID ||
        new URLSearchParams(location.search).has('internal')) return;
    this.available.set(true);
    try {
      const saved = JSON.parse(localStorage.getItem(preferenceKey) || 'null');
      if (saved?.expires > Date.now() && ['accepted', 'declined'].includes(saved.choice)) {
        this.setPreference(saved.choice, false);
      }
    } catch { /* Storage can be disabled. */ }

    this.zone.runOutsideAngular(() => {
      const controller = new AbortController();
      const passive = { passive: true, signal: controller.signal };
      const activity = () => this.activity();
      window.addEventListener('scroll', activity, passive);
      window.addEventListener('pointerdown', activity, passive);
      window.addEventListener('keydown', activity, passive);
      window.addEventListener('pagehide', () => this.flush(), passive);
      window.addEventListener('storage', event => {
        if (event.key !== preferenceKey && event.key !== null) return;
        try {
          const choice = JSON.parse(event.newValue || 'null')?.choice;
          if (choice !== 'accepted') this.zone.run(() => this.setPreference('declined', false));
        } catch { /* Ignore malformed preferences. */ }
      }, passive);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.flush();
          this.lastActive = 0;
        } else this.activity();
      }, passive);
      this.destroy.onDestroy(() => { this.flush(); controller.abort(); });
    });
  }

  setPreference(choice: 'accepted' | 'declined', persist = true): void {
    if (!this.available() || this.preference() === choice) return;
    this.preference.set(choice);
    try {
      if (persist) localStorage.setItem(preferenceKey, JSON.stringify({ choice, expires: Date.now() + 180 * 86400000 }));
      if (choice === 'declined') localStorage.removeItem(visitorKey);
    } catch { /* The form also works without storage. */ }
    if (choice === 'declined') {
      clearTimeout(this.timer);
      this.timer = undefined;
      this.queue = [];
      this.seen.clear();
      this.session = '';
      return;
    }
    this.session = crypto.randomUUID();
    this.visitor = crypto.randomUUID();
    try {
      const saved = localStorage.getItem(visitorKey);
      if (saved && /^[a-f\d-]{36}$/i.test(saved)) this.visitor = saved;
      localStorage.setItem(visitorKey, this.visitor);
    } catch { /* Use a session-only estimate. */ }
    this.engagedMs = 0;
    this.sentSeconds = 0;
    this.sequence = 0;
    this.lastActive = this.accountedAt = performance.now();
    this.record('page_view');
    this.record('unique_visitor');
    this.activity(false);
  }

  private activity(measureScroll = true): void {
    if (!this.session || document.hidden) return;
    this.accountTime();
    this.lastActive = performance.now();
    if (measureScroll) {
      const height = document.documentElement.scrollHeight;
      const depth = (scrollY + innerHeight + 2) / height * 100;
      for (const threshold of [25, 50, 75, 100]) {
        if (depth >= threshold) this.record('scroll_depth', String(threshold));
      }
    }
    const bounds = this.form?.getBoundingClientRect();
    if (bounds && bounds.top < innerHeight && bounds.bottom > 0) this.record('form_view');
    this.schedule();
  }

  record(name: EventName, detail = ''): void {
    const key = name + ':' + detail;
    if (!this.session || this.seen.has(key)) return;
    this.seen.add(key);
    this.queue.push({ name, detail, seq: ++this.sequence, value: 0 });
    this.schedule();
  }

  private schedule(): void {
    if (this.timer === undefined) this.zone.runOutsideAngular(() => {
      this.timer = setTimeout(() => this.flush(), 8000);
    });
  }

  private accountTime(): void {
    const now = performance.now();
    if (this.lastActive > 0) this.engagedMs += Math.max(0, Math.min(now, this.lastActive + 30000) - this.accountedAt);
    this.accountedAt = now;
  }

  flush(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    if (!this.session) return;
    this.accountTime();
    const seconds = Math.min(3600, Math.floor(this.engagedMs / 1000));
    if (seconds > this.sentSeconds) {
      this.sentSeconds = seconds;
      this.queue.push({ name: 'engagement_time', detail: '', seq: ++this.sequence, value: seconds });
    }
    if (!this.queue.length) return;
    const params = new URLSearchParams(location.search);
    const tags = Object.fromEntries(utmKeys.flatMap(key => {
      const value = params.get(key)?.trim().toLowerCase().normalize('NFD')
        .replace(/\p{M}/gu, '').replace(/\s+/g, '-');
      return value && /^(?=.*[a-z])[a-z\d_-]{1,64}$/.test(value) && !/\d{8,}/.test(value) ? [[key, value]] : [];
    }));
    let source = 'direct';
    try {
      const ref = new URL(document.referrer);
      if (ref.origin !== location.origin) {
        source = ['instagram', 'facebook', 'google', 'tiktok'].find(site =>
          new RegExp('(^|\\.)' + site + '\\.').test(ref.hostname)) || 'referral';
      }
    } catch { /* Direct traffic. */ }
    const device = matchMedia('(max-width: 639px)').matches ? 'mobile' :
      matchMedia('(max-width: 1023px) and (pointer: coarse)').matches ? 'tablet' : 'desktop';
    const body = JSON.stringify({ session: this.session, visitor: this.visitor, tags, source, device, events: this.queue });
    this.queue = [];
    const endpoint = API_BASE_URL + '/public/conversions/events';
    if (!navigator.sendBeacon?.(endpoint, new Blob([body], { type: 'application/json' }))) {
      void fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
    }
  }
}
