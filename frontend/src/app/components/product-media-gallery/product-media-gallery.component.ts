import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnDestroy,
  Output,
  ViewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import {
  PlaybackSession,
  ProductGalleryMedia,
  ProductPlaybackService
} from '../../services/product-playback.service';
import { MuxPlayerLoaderService } from '../../services/mux-player-loader.service';
import { PublicAnalyticsService, PublicAnalyticsEvent } from '../../services/public-analytics.service';
import type MuxPlayerElement from '@mux/mux-player';
import { MenuImageDirective } from '../public-menu-view/menu-image.directive';

type GallerySlide =
  | { key: string; kind: 'image'; imageUrl: string }
  | { key: string; kind: 'video'; media: ProductGalleryMedia };

@Component({
  selector: 'app-product-media-gallery',
  standalone: true,
  imports: [CommonModule, MenuImageDirective],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  host: { '[class.mobile-preview]': 'previewMode' },
  template: `
    @if (slides.length > 0) {
      <section
        class="media-gallery"
        [attr.tabindex]="session ? -1 : 0"
        aria-label="Galeria do produto"
        (keydown.arrowLeft)="!session && previous()"
        (keydown.arrowRight)="!session && next()"
        (touchstart)="onTouchStart($event)"
        (touchend)="onTouchEnd($event)">
        <div
          class="media-stage"
          [attr.inert]="session ? '' : null"
          [class.video-stage]="activeSlide.kind === 'video'">
          @if (activeSlide.kind === 'image') {
            <img [appMenuImage]="activeSlide.imageUrl" menuImageKind="detail" [alt]="productName" class="media-image" />
          } @else {
            <div class="video-poster">
              <img class="poster-image" [appMenuImage]="imageUrl" menuImageKind="detail" alt="" />
              <div class="poster-shade"></div>
              <button
                type="button"
                class="play-button"
                [disabled]="loading"
                [attr.aria-label]="loading ? 'Preparando vídeo' : 'Reproduzir vídeo de ' + productName"
                (click)="play(activeSlide.media)">
                @if (loading) {
                  <span class="loading-ring" aria-hidden="true"></span>
                  <span>Preparando</span>
                } @else {
                  <span class="play-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                  </span>
                  <span>Assistir vídeo</span>
                }
              </button>
            </div>
          }

          <span class="media-wave-decoration" aria-hidden="true"></span>
          @if (slides.length > 1) {
            <button type="button" class="nav-button previous" aria-label="Mídia anterior" (click)="previous()">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m15 18-6-6 6-6"/></svg>
            </button>
            <button type="button" class="nav-button next" aria-label="Próxima mídia" (click)="next()">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m9 18 6-6-6-6"/></svg>
            </button>
          }
        </div>

        @if (errorMessage) {
          <div class="playback-error" role="alert">
            <span>{{ errorMessage }}</span>
            <button type="button" (click)="retry()">Tentar novamente</button>
          </div>
        }

        @if (slides.length > 1) {
          <div class="gallery-dots" role="tablist" aria-label="Selecionar mídia" [attr.inert]="session ? '' : null">
            @for (slide of slides; track slide.key; let index = $index) {
              <button
                type="button"
                role="tab"
                class="gallery-dot"
                [class.active]="index === activeIndex"
                [attr.aria-selected]="index === activeIndex"
                [attr.aria-label]="(slide.kind === 'video' ? 'Vídeo' : 'Foto') + ' ' + (index + 1)"
                (click)="select(index)">
              </button>
            }
          </div>
        }

        @if (session && activeMediaId && activeSlide.kind === 'video') {
          <div
            class="video-lightbox"
            role="dialog"
            aria-modal="true"
            [attr.aria-label]="'Vídeo de ' + productName"
            (click)="closeExpanded()">
            <div
              class="expanded-player-shell"
              [style.width]="expandedPlayerWidth"
              [style.aspect-ratio]="playerAspectRatio"
              (click)="$event.stopPropagation()">
              <div class="expanded-player-topbar">
                <span>{{ productName }}</span>
                <span class="muted-label" aria-label="Reprodução sem áudio">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="m22 9-6 6M16 9l6 6"/></svg>
                  Sem áudio
                </span>
              </div>
              <mux-player
                #player
                disable-tracking
                disable-cookies
                no-volume-pref
                no-muted-pref
                class="mux-player expanded-player"
                [attr.playback-id]="session.playbackId"
                [attr.playback-token]="session.playbackToken"
                [attr.metadata-video-id]="activeSlide.media.id"
                [attr.metadata-video-title]="session.videoTitle"
                [attr.poster]="imageUrl || null"
                preload="none"
                muted
                autoplay
                playsinline
                (loadedmetadata)="onPlayerMetadata($event)"
                (playing)="onPlaying()"
                (timeupdate)="onVideoProgress($event)"
                (ended)="onVideoProgress($event, true)"
                (error)="onPlayerError()">
              </mux-player>
              <button type="button" class="close-video-button" aria-label="Fechar vídeo" (click)="closeExpanded()">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M18 6 6 18M6 6l12 12"/></svg>
              </button>
            </div>
          </div>
        }
      </section>
    }
  `,
  styles: [`
    :host { display: block; }
    .media-gallery { outline: none; }
    .media-gallery:focus-visible { box-shadow: inset 0 0 0 3px var(--accent-color); }
    .media-stage {
      position: relative;
      aspect-ratio: var(--product-media-ratio, 16 / 10);
      border-radius: var(--product-media-radius, 0);
      overflow: hidden;
      clip-path: var(--product-media-corners, none);
      mask: var(--product-media-mask, none);
      background: color-mix(in srgb, var(--surface-color) 82%, #000);
    }
    /* Decoration stays on the poster stage; the expanded player is its sibling. */
    .media-wave-decoration {
      display: var(--product-media-wave-display, none); position: absolute; inset: auto 0 -1px;
      height: var(--product-media-wave-height, 64px); z-index: 1; pointer-events: none; background: var(--primary-color);
      mask: var(--product-media-wave-mask) center / 100% 100% no-repeat;
    }
    .media-wave-decoration::before, .media-wave-decoration::after {
      --wave-step: var(--product-media-wave-step, 6px);
      content: ''; position: absolute; inset: var(--wave-step) 0 calc(-1 * var(--wave-step)); background: var(--accent-color);
      mask: var(--product-media-wave-mask) center / 100% 100% no-repeat;
    }
    .media-wave-decoration::after { --wave-step: calc(2 * var(--product-media-wave-step, 6px)); background: var(--surface-color); }
    .media-stage::before {
      content: var(--product-media-frame, none);
      position: absolute; inset: 0; z-index: 1; pointer-events: none;
      border-radius: inherit;
      box-shadow: var(--product-media-frame-shadow, none);
    }
    .media-stage::after {
      content: var(--product-media-corner-decoration, none);
      position: absolute; inset: 0; z-index: 1; pointer-events: none;
      background: var(--accent-color);
      clip-path: var(--product-media-corner-outline);
      mask: linear-gradient(#000 0 0) top left / 26px 26px no-repeat, linear-gradient(#000 0 0) top right / 26px 26px no-repeat, linear-gradient(#000 0 0) bottom left / 38px 38px no-repeat, linear-gradient(#000 0 0) bottom right / 38px 38px no-repeat;
    }
    .media-stage.video-stage { max-width: 100%; margin-inline: auto; background: #161114; }
    .media-image, .mux-player { display: block; width: 100%; height: 100%; object-fit: cover; }
    .mux-player { --media-object-fit: cover; }
    .video-poster {
      position: relative;
      width: 100%;
      height: 100%;
      display: grid;
      place-items: center;
      background-position: center;
      background-size: cover;
      background-color: #211B1E;
    }
    .poster-shade { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(17,12,14,.16), rgba(17,12,14,.64)); }
    .play-button {
      position: relative;
      z-index: 1;
      min-height: 48px;
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 9px 16px 9px 9px;
      border: 1px solid rgba(255,255,255,.5);
      border-radius: 999px;
      color: #fff;
      background: rgba(20, 14, 17, .78);
      backdrop-filter: blur(12px);
      font: inherit;
      font-weight: 750;
      cursor: pointer;
      box-shadow: 0 10px 26px rgba(0,0,0,.28);
      transition: transform 180ms ease, background 180ms ease;
    }
    .play-button:focus-visible, .nav-button:focus-visible, .gallery-dot:focus-visible, .playback-error button:focus-visible {
      outline: 3px solid color-mix(in srgb, var(--accent-color) 75%, white);
      outline-offset: 2px;
    }
    .play-button:disabled { cursor: wait; opacity: .86; }
    .play-icon { width: 31px; height: 31px; display: grid; place-items: center; border-radius: 50%; background: var(--accent-color); }
    .play-icon svg { width: 18px; height: 18px; margin-left: 2px; }
    .loading-ring { width: 24px; height: 24px; border: 2px solid rgba(255,255,255,.28); border-top-color: #fff; border-radius: 50%; animation: spin .8s linear infinite; }
    .nav-button {
      position: absolute;
      z-index: 3;
      top: 50%;
      transform: translateY(-50%);
      width: 38px;
      height: 38px;
      border: 1px solid rgba(255,255,255,.35);
      border-radius: 50%;
      display: grid;
      place-items: center;
      color: #fff;
      background: rgba(20,14,17,.65);
      backdrop-filter: blur(8px);
      cursor: pointer;
    }
    .nav-button svg { width: 20px; height: 20px; }
    .nav-button.previous { left: 12px; }
    .nav-button.next { right: 12px; }
    .gallery-dots { display: flex; justify-content: center; gap: 0; padding: 0 12px; background: var(--product-media-dots-background, transparent); }
    .gallery-dot { width:44px; height:44px; padding:0; border:0; background:transparent; display:grid; place-items:center; cursor:pointer; }
    .gallery-dot::before { content:''; width:8px; height:8px; border-radius:99px; background:color-mix(in srgb,var(--text-secondary) 35%,transparent); transition:width 180ms ease,background-color 180ms ease; }
    .gallery-dot.active::before { width:24px; background:var(--accent-color); }
    .nav-button,.close-video-button { min-width:44px; min-height:44px; }
    @media(prefers-reduced-motion:reduce) { .gallery-dot::before {transition:none} }
    .playback-error { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 14px; background: #FFF3F3; color: #8B1A3A; font-size: .8rem; }
    .playback-error button { border: 1px solid currentColor; border-radius: 8px; padding: 6px 9px; background: transparent; color: inherit; font: inherit; font-weight: 700; cursor: pointer; }
    .video-lightbox {
      position: fixed;
      inset: 0;
      z-index: 300;
      display: grid;
      place-items: center;
      padding: 24px;
      background: rgba(12, 8, 10, .9);
      backdrop-filter: blur(16px) saturate(120%);
      -webkit-backdrop-filter: blur(16px) saturate(120%);
      animation: lightboxFade 220ms ease-out;
    }
    .expanded-player-shell {
      position: relative;
      max-width: 94vw;
      max-height: 84vh;
      overflow: hidden;
      border: 1px solid rgba(255,255,255,.18);
      border-radius: 22px;
      background: #0E0B0D;
      box-shadow: 0 28px 80px rgba(0,0,0,.55), 0 0 0 1px rgba(255,255,255,.04);
      animation: playerZoom 280ms cubic-bezier(.16, 1, .3, 1);
    }
    .expanded-player { width: 100%; height: 100%; --media-object-fit: contain; }
    .expanded-player-topbar {
      position: absolute;
      z-index: 4;
      top: 0;
      left: 0;
      right: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 58px 24px 16px;
      color: #fff;
      font-size: .82rem;
      font-weight: 750;
      pointer-events: none;
      background: linear-gradient(180deg, rgba(0,0,0,.72), transparent);
    }
    .expanded-player-topbar > span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .muted-label { display: inline-flex; align-items: center; gap: 6px; flex: 0 0 auto; color: rgba(255,255,255,.78); font-size: .7rem; }
    .muted-label svg { width: 15px; height: 15px; }
    .close-video-button {
      position: absolute;
      z-index: 6;
      top: 11px;
      right: 11px;
      width: 38px;
      height: 38px;
      display: grid;
      place-items: center;
      border: 1px solid rgba(255,255,255,.28);
      border-radius: 50%;
      color: #fff;
      background: rgba(18,12,15,.7);
      backdrop-filter: blur(10px);
      cursor: pointer;
      transition: transform 180ms ease, background 180ms ease;
    }
    .close-video-button svg { width: 19px; height: 19px; }
    .close-video-button:focus-visible { outline: 3px solid color-mix(in srgb, var(--accent-color) 75%, white); outline-offset: 3px; }
    .poster-image { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
    .menu-image-loading { opacity:0; }
    .menu-image-ready { opacity:1; }
    .media-image,.poster-image { transition:opacity 180ms ease; background:color-mix(in srgb,var(--surface-color,#e9e6e2) 80%,#8a8075 20%); }
    .menu-image-failed { object-fit:contain; }
    @media(prefers-reduced-motion:reduce) { .media-image,.poster-image {transition:none}.loading-ring {animation:none} }
    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes lightboxFade { from { opacity: 0; } to { opacity: 1; } }
    @keyframes playerZoom { from { opacity: 0; transform: translateY(12px) scale(.86); } to { opacity: 1; transform: translateY(0) scale(1); } }
    @media (hover: hover) {
      .play-button:hover { transform: translateY(-2px); background: rgba(20,14,17,.9); }
      .close-video-button:hover { transform: scale(1.06); background: rgba(35,22,28,.9); }
    }
    @media (max-width: 640px) {
      .media-stage { touch-action: pan-y; }
      .nav-button { display: none; }
      .video-lightbox { padding: 14px; }
      .expanded-player-shell { max-width: 96vw; max-height: 82vh; border-radius: 18px; }
      .expanded-player-topbar { padding-left: 13px; }
    }
    :host(.mobile-preview) .media-stage { touch-action: pan-y; }
    :host(.mobile-preview) .nav-button { display: none; }
    :host(.mobile-preview) .video-lightbox { padding: 14px; }
    :host(.mobile-preview) .expanded-player-shell { max-width: 374.4px; max-height: 606.8px; border-radius: 18px; }
    :host(.mobile-preview) .expanded-player-topbar { padding-left: 13px; }
    @media (prefers-reduced-motion: reduce) {
      .play-button, .gallery-dot { transition: none; }
      .loading-ring { animation-duration: 1.4s; }
      .video-lightbox, .expanded-player-shell { animation: none; }
    }
  `]
})
export class ProductMediaGalleryComponent implements OnDestroy {
  @Input({ required: true }) itemId = '';
  @Input({ required: true }) productName = '';
  @Input() imageUrl: string | null = null;
  @Input() media: ProductGalleryMedia[] = [];
  @Input() publicSlug: string | null = null;
  @Input() previewMode = false;
  @Output() expandedChange = new EventEmitter<boolean>();
  @ViewChild('player') player?: ElementRef<HTMLElement & { pause?: () => void; videoWidth?: number; videoHeight?: number }>;

  activeIndex = 0;
  activeMediaId: string | null = null;
  session: PlaybackSession | null = null;
  loading = false;
  errorMessage: string | null = null;
  playerAspectRatio = '16 / 9';
  expandedPlayerWidth = 'min(92vw, 960px)';
  private touchStartX: number | null = null;
  private analyticsPlayId: string | null = null;
  private playStarted = false;
  private destroyed = false;
  private playVersion = 0;
  private cachedMedia?: ProductGalleryMedia[];
  private cachedImage?: string | null;
  private cachedSlides: GallerySlide[] = [];
  private returnFocus: HTMLElement | null = null;

  constructor(
    private readonly playback: ProductPlaybackService,
    private readonly playerLoader: MuxPlayerLoaderService,
    private readonly cdr: ChangeDetectorRef,
    private readonly analytics: PublicAnalyticsService,
    private readonly host: ElementRef<HTMLElement>
  ) {}

  get slides(): GallerySlide[] {
    if (this.cachedMedia === this.media && this.cachedImage === this.imageUrl) return this.cachedSlides;
    this.cachedMedia = this.media; this.cachedImage = this.imageUrl;
    const result: GallerySlide[] = [];
    const videos = this.media
      .filter(item => item.mediaType === 'video' && item.source === 'mux')
      .sort((a, b) => a.position - b.position);
    for (const media of videos) {
      result.push({ key: media.id, kind: 'video', media });
    }
    if (this.imageUrl || !result.length) result.push({ key: 'primary-image', kind: 'image', imageUrl: this.imageUrl || '/assets/menu/image-placeholder.svg' });
    this.cachedSlides = result;
    return this.cachedSlides;
  }

  get activeSlide(): GallerySlide {
    return this.slides[Math.min(this.activeIndex, this.slides.length - 1)];
  }

  async play(media: ProductGalleryMedia): Promise<void> {
    if (this.loading) return;
    const version = ++this.playVersion;
    this.returnFocus = document.activeElement as HTMLElement | null;
    this.loading = true;
    this.errorMessage = null;
    this.applyPlayerLayout(media.aspectRatio);
    try {
      const [response] = await Promise.all([firstValueFrom(this.playback.requestPlayback(
        this.itemId,
        media.id,
        this.publicSlug,
        this.previewMode
      )), this.playerLoader.load()]);
      if (this.destroyed || version !== this.playVersion) return;
      this.activeMediaId = media.id;
      this.analyticsPlayId = crypto.randomUUID();
      this.playStarted = false;
      this.session = response.data;
      this.expandedChange.emit(true);
      requestAnimationFrame(() => { if (!this.destroyed) this.host.nativeElement.querySelector<HTMLButtonElement>('.close-video-button')?.focus(); });
    } catch {
      if (this.destroyed || version !== this.playVersion) return;
      this.errorMessage = 'Não foi possível carregar o vídeo agora.';
      this.activeMediaId = null;
      this.session = null;
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  retry(): void {
    if (this.activeSlide.kind === 'video') void this.play(this.activeSlide.media);
  }

  closeExpanded(): void {
    this.stopPlayback();
  }

  onPlayerMetadata(event: Event): void {
    if (this.activeSlide.kind === 'video') this.applyPlayerLayout(this.activeSlide.media.aspectRatio);
  }

  onPlaying(): void {
    this.playStarted = true;
    this.videoEvent('VIDEO_PLAY');
  }

  onVideoProgress(event: Event, ended = false): void {
    const player = event.target as MuxPlayerElement;
    // Mux Player 3 exposes the underlying media; it does not proxy HTMLMediaElement.played.
    const played = player.media?.played;
    if (!this.playStarted || !played || !Number.isFinite(player.duration) || player.duration <= 0) return;
    let watched = 0;
    for (let i = 0; i < played.length; i++) watched += played.end(i) - played.start(i);
    const fraction = watched / player.duration;
    if (fraction >= .25) this.videoEvent('VIDEO_25');
    if (fraction >= .5) this.videoEvent('VIDEO_50');
    if (ended && fraction >= .95) this.videoEvent('VIDEO_100');
  }

  private videoEvent(eventName: PublicAnalyticsEvent): void {
    if (this.previewMode || !this.activeMediaId || !this.analyticsPlayId || !this.session) return;
    this.analytics.record(this.publicSlug, eventName, { itemId: this.itemId, mediaId: this.activeMediaId, playId: this.analyticsPlayId });
  }

  onPlayerError(): void {
    if (!this.session) return;
    this.stopPlayback();
    this.errorMessage = this.previewMode
      ? 'Vídeo indisponível. Tente novamente; se o erro persistir, reenvie o vídeo e publique o cardápio.'
      : 'Vídeo indisponível no momento. Tente novamente ou avise o estabelecimento.';
    this.cdr.markForCheck();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.session) this.closeExpanded();
  }

  previous(): void { this.select((this.activeIndex - 1 + this.slides.length) % this.slides.length); }
  next(): void { this.select((this.activeIndex + 1) % this.slides.length); }

  select(index: number): void {
    if (index === this.activeIndex || index < 0 || index >= this.slides.length) return;
    this.stopPlayback();
    this.activeIndex = index;
  }

  onTouchStart(event: TouchEvent): void { this.touchStartX = event.changedTouches[0]?.clientX ?? null; }
  onTouchEnd(event: TouchEvent): void {
    if (this.touchStartX === null) return;
    const delta = (event.changedTouches[0]?.clientX ?? this.touchStartX) - this.touchStartX;
    this.touchStartX = null;
    if (Math.abs(delta) < 44) return;
    delta < 0 ? this.next() : this.previous();
  }

  ngOnDestroy(): void { this.destroyed = true; this.stopPlayback(); }

  private stopPlayback(): void {
    this.playVersion++;
    this.player?.nativeElement.pause?.();
    this.session = null;
    this.activeMediaId = null;
    this.analyticsPlayId = null;
    this.playStarted = false;
    this.errorMessage = null;
    this.playerAspectRatio = '16 / 9';
    this.expandedPlayerWidth = 'min(92vw, 960px)';
    this.expandedChange.emit(false);
    requestAnimationFrame(() => { if (!this.destroyed && this.returnFocus?.isConnected) this.returnFocus.focus(); });
  }

  private applyPlayerLayout(aspectRatio: ProductGalleryMedia['aspectRatio']): void {
    const numericRatio = aspectRatio === '9:16' ? 9 / 16 : 16 / 9;
    const widthLimit = aspectRatio === '9:16' ? 520 : 960;
    const availableWidth = (this.previewMode ? 390 : window.innerWidth) * .94;
    const availableHeight = (this.previewMode ? 740 : window.innerHeight) * .84;
    const maxWidth = Math.min(availableWidth, availableHeight * numericRatio, widthLimit);
    this.playerAspectRatio = this.cssAspectRatio(aspectRatio);
    this.expandedPlayerWidth = `${Math.max(220, Math.round(maxWidth))}px`;
  }

  private cssAspectRatio(aspectRatio: ProductGalleryMedia['aspectRatio']): string {
    return aspectRatio === '9:16' ? '9 / 16' : '16 / 9';
  }
}
