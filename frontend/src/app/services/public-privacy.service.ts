import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { API_BASE_URL } from '../constants/api';

interface Choice { statistics: boolean; expiresAt: number }
interface PreferenceResponse { data: Choice | null }

export function browserPrivacySignal(): boolean {
  return typeof navigator !== 'undefined' && (navigator.doNotTrack === '1' ||
    (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true);
}

@Injectable({ providedIn: 'root' })
export class PublicPrivacyService {
  private readonly http = inject(HttpClient);
  private readonly slug = signal('');
  private readonly choice = signal<Choice | null>(null);
  private request?: Subscription;
  private expiry?: ReturnType<typeof setTimeout>;
  private channel?: BroadcastChannel;
  private revision = 0;

  readonly ready = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly signalActive = signal(false);
  readonly existing = signal(false);
  readonly hasChoice = computed(() => this.choice() !== null || this.signalActive());
  readonly statistics = computed(() => this.choice()?.statistics === true && !this.signalActive());

  open(slug: string): void {
    this.close();
    this.slug.set(slug);
    this.signalActive.set(browserPrivacySignal());
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel('pc-menu-privacy');
      this.channel.onmessage = ({ data }) => {
        if (data?.slug !== slug) return;
        if (data.revoking === true) {
          this.revision++;
          this.request?.unsubscribe();
          this.saving.set(false);
          this.apply(null, false);
        } else {
          this.read(false);
        }
      };
    }
    this.read(true);
  }

  allows(slug: string | null): boolean {
    return slug === this.slug() && this.statistics() &&
      (this.choice()?.expiresAt ?? 0) > Date.now() && !browserPrivacySignal() && !this.blocked(this.slug());
  }

  private read(existing: boolean): void {
    const slug = this.slug();
    if (!slug) return;
    const revision = ++this.revision;
    this.request?.unsubscribe();
    this.saving.set(false);
    this.request = this.http.get<PreferenceResponse>(this.url(slug)).subscribe({
      next: ({ data }) => {
        if (this.revision !== revision) return;
        this.apply(this.blocked(slug) && data?.statistics ? null : data, existing);
        this.ready.set(true);
      },
      error: () => {
        if (this.revision !== revision) return;
        this.apply(null, false);
        this.ready.set(true);
      }
    });
  }

  save(statistics: boolean): void {
    const slug = this.slug();
    if (!slug || this.saving()) return;
    const revision = ++this.revision;
    const allow = statistics && !browserPrivacySignal();
    this.request?.unsubscribe();
    this.error.set('');
    this.saving.set(true);
    if (!allow) {
      this.markBlocked(slug, true);
      this.apply(null, false);
      this.channel?.postMessage({ slug, revoking: true });
    }
    this.request = this.http.post<PreferenceResponse>(this.url(slug), {
      statistics: allow, privacySignal: browserPrivacySignal(),
    }).subscribe({
      next: ({ data }) => {
        if (this.revision !== revision) return;
        this.markBlocked(slug, false);
        this.apply(data, false);
        this.saving.set(false);
        this.ready.set(true);
        this.channel?.postMessage({ slug, revoking: false });
      },
      error: () => {
        if (this.revision !== revision) return;
        this.saving.set(false);
        this.error.set('Não foi possível salvar a preferência. Tente novamente.');
      }
    });
  }

  close(): void {
    this.revision++;
    this.request?.unsubscribe();
    this.channel?.close();
    this.channel = undefined;
    this.slug.set('');
    this.ready.set(false);
    this.saving.set(false);
    this.error.set('');
    this.apply(null, false);
  }

  private apply(choice: Choice | null, existing: boolean): void {
    clearTimeout(this.expiry);
    this.existing.set(existing);
    this.choice.set(choice);
    if (choice) {
      // Browsers limit a single timer to roughly 24 days.
      const expire = () => {
        const remaining = choice.expiresAt - Date.now();
        if (remaining <= 0) this.apply(null, false);
        else this.expiry = setTimeout(expire, Math.min(remaining, 2_147_000_000));
      };
      expire();
    }
  }

  private url(slug: string): string {
    return `${API_BASE_URL}/public/menu/${encodeURIComponent(slug)}/privacy`;
  }

  // A failed revocation stays effective locally until the server confirms it.
  private blocked(slug: string): boolean {
    try { return localStorage.getItem(`pc_privacy_block:${slug}`) === '1'; } catch { return false; }
  }
  private markBlocked(slug: string, blocked: boolean): void {
    try {
      if (blocked) localStorage.setItem(`pc_privacy_block:${slug}`, '1');
      else localStorage.removeItem(`pc_privacy_block:${slug}`);
    } catch {}
  }
}
