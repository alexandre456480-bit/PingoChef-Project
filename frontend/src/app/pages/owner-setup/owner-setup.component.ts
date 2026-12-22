import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, OnInit, afterNextRender, computed, inject, Injector, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom, take } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LucideArrowRight, LucideCheck, LucideDynamicIcon, LucideImage, LucideStore, LucideType, LucidePalette, LucideUtensils, LucideLayoutTemplate, LucideUpload, LucidePencil } from '@lucide/angular';
import { API_BASE_URL } from '../../constants/api';
import { AVAILABLE_TEMPLATES } from '../../constants/menu-templates';
import { buildPublicMenuUrl } from '../../constants/public-menu';
import { AuthService } from '../../services/auth.service';
import { AVAILABLE_PALETTES, DesignService, PaletteColors, PaletteConfig } from '../../services/design.service';
import { ImageCropService } from '../../services/image-crop.service';
import { imageSaveError } from '../../services/image-payload.service';
import { DialogFocusDirective } from '../../components/dialog-focus.directive';

const steps = [
  { label: 'Nome e link', title: 'Como se chama seu negócio?', icon: LucideStore },
  { label: 'Descrição', title: 'Apresente seu estabelecimento', icon: LucideType },
  { label: 'Logo', title: 'Dê um rosto ao cardápio', icon: LucideImage },
  { label: 'Cores', title: 'Escolha as cores da sua marca', icon: LucidePalette },
  { label: 'Produto', title: 'Cadastre seu primeiro produto', icon: LucideUtensils },
  { label: 'Template', title: 'Escolha o visual do cardápio', icon: LucideLayoutTemplate },
] as const;

@Component({
  selector: 'app-owner-setup',
  imports: [FormsModule, DialogFocusDirective, LucideArrowRight, LucideCheck, LucideDynamicIcon, LucideUpload, LucidePencil],
  templateUrl: './owner-setup.component.html',
  styleUrl: './owner-setup.component.css',
})
export class OwnerSetupComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly design = inject(DesignService);
  private readonly crop = inject(ImageCropService);
  private readonly http = inject(HttpClient);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly stepHeading = viewChild<ElementRef<HTMLHeadingElement>>('stepHeading');

  readonly steps = steps;
  readonly closed = output<void>();
  readonly step = signal(0);
  readonly activeCard = computed(() => [{ index: this.step() }]);
  readonly business = this.auth.currentBusiness;
  readonly saving = signal(false);
  readonly loadingDesign = signal(false);
  readonly designReady = signal(false);
  readonly cropping = signal(false);
  readonly error = signal('');
  readonly confetti = signal<{ id: number }[]>([]);
  readonly logo = signal<string | null>(null);
  readonly palettes = AVAILABLE_PALETTES.filter(palette =>
    ['neutral', 'terracotta_table', 'olive_garden', 'coastal_blue', 'rose_patisserie', 'obsidian_luxe'].includes(palette.key),
  );
  readonly templates = AVAILABLE_TEMPLATES.filter(template =>
    ['default', 'arched-cover', 'immersive-cover', 'signature-cover'].includes(template.key),
  );
  readonly colorFields: { key: keyof PaletteColors; label: string }[] = [
    { key: 'primary', label: 'Principal' },
    { key: 'secondary', label: 'Secundária' },
    { key: 'accent', label: 'Destaques' },
    { key: 'background', label: 'Fundo' },
    { key: 'surface', label: 'Cartões' },
    { key: 'textPrimary', label: 'Títulos' },
    { key: 'textSecondary', label: 'Textos' },
  ];
  name = '';
  slug = '';
  readonly slugTaken = signal(false);
  description = '';
  productName = '';
  productPrice = '';
  palette = signal<PaletteConfig>(this.palettes[0]);
  templateKey = signal('');

  ngOnInit() {
    this.step.set(this.auth.account()?.onboarding?.setupStep ?? 0);
    this.name = this.business()?.name ?? '';
    this.slug = this.business()?.slug ?? '';
    this.description = this.business()?.description ?? '';
    this.logo.set(this.business()?.logo_url ?? null);
    if (this.step() >= 3) void this.loadDesign();
    this.focusHeading();
  }

  async loadDesign() {
    this.error.set('');
    this.loadingDesign.set(true);
    try {
      await firstValueFrom(this.design.loadDesign().pipe(takeUntilDestroyed(this.destroyRef)));
      this.palette.set(this.design.currentPalette());
      const key = this.design.currentTemplate().key;
      this.templateKey.set(this.templates.some(template => template.key === key) ? key : '');
      this.designReady.set(true);
    } catch {
      if (!this.destroyRef.destroyed) this.error.set('Não foi possível carregar o visual. Tente novamente.');
    } finally {
      this.loadingDesign.set(false);
    }
  }

  chooseLogo(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.cropping() || this.saving()) return;
    this.error.set('');
    this.cropping.set(true);
    this.crop.open(file, { title: 'Logo do estabelecimento', ratio: 1, fit: 'contain' })
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: image => { if (image) this.logo.set(image); },
        error: error => {
          this.cropping.set(false);
          this.error.set(imageSaveError(error, 'Não foi possível preparar a imagem.'));
        },
        complete: () => this.cropping.set(false),
      });
  }

  customize(key?: keyof PaletteColors, color?: string) {
    if (color && !/^#[a-f0-9]{6}$/i.test(color)) return;
    this.palette.update(current => ({
      key: 'custom', name: 'Personalizada', isCustom: true,
      colors: key && color ? { ...current.colors, [key]: color } : { ...current.colors },
    }));
  }

  colorInput(hex: string): string {
    return hex.length === 4 ? '#' + [...hex.slice(1)].map(digit => digit.repeat(2)).join('') : hex;
  }

  private priceCents(): number {
    const parts = /^(\d{1,6})(?:[,.](\d{1,2}))?$/.exec(this.productPrice.trim());
    return parts ? Number(parts[1]) * 100 + Number((parts[2] ?? '').padEnd(2, '0')) : 0;
  }

  updateSlug(value: string): void {
    this.slug = value.toLowerCase();
    this.slugTaken.set(false);
  }

  previewUrl(): string {
    return buildPublicMenuUrl(this.slug.trim() || 'meu-restaurante');
  }

  canContinue(): boolean {
    if (this.saving() || this.cropping()) return false;
    switch (this.step()) {
      case 0: return this.name.trim().length >= 2 && this.name.trim().length <= 100
        && /^[a-z0-9-]{2,50}$/.test(this.slug.trim()) && !this.slugTaken();
      case 1: return !!this.description.trim() && this.description.trim().length <= 500;
      case 2: return !!this.logo();
      case 3: return this.designReady();
      case 4: return this.productName.trim().length >= 2 && this.productName.trim().length <= 100 && this.priceCents() > 0;
      case 5: return this.designReady() && !!this.templateKey();
      default: return true;
    }
  }

  async next(skip = false) {
    if (skip ? this.saving() || this.cropping() : !this.canContinue()) return;
    const step = this.step();
    if (step === this.steps.length) {
      this.closed.emit();
      return;
    }
    this.saving.set(true);
    this.error.set('');
    try {
      if (!skip) await this.saveStepData(step);
      const body = skip ? { step, skip: true } : step === 4
        ? { step, product: { name: this.productName.trim(), priceCents: this.priceCents() } }
        : { step };
      const { data } = await firstValueFrom(this.http.patch<{ data: { step: number } }>(
        `${API_BASE_URL}/business/initial-setup`,
        body,
      ).pipe(takeUntilDestroyed(this.destroyRef)));
      this.auth.account.update(account => account ? {
        ...account, onboarding: { ...account.onboarding, setupStep: data.step },
      } : account);
      this.advanceCard(data.step, !skip);
    } catch (error) {
      if (!this.destroyRef.destroyed) {
        if (step === 0 && error instanceof HttpErrorResponse && error.error?.error?.code === 'SLUG_ALREADY_EXISTS') {
          this.slugTaken.set(true);
          return;
        }
        this.error.set(imageSaveError(error, skip
          ? 'Não foi possível pular esta etapa. Tente novamente.'
          : 'Não foi possível salvar esta etapa. Tente novamente.'));
      }
    } finally {
      this.saving.set(false);
    }
  }

  private advanceCard(step: number, celebrate: boolean) {
    this.step.set(step);
    this.confetti.set(celebrate ? Array.from({ length: 24 }, (_, index) => ({ id: step * 24 + index })) : []);
    if (step >= 3 && step < 6 && !this.designReady()) void this.loadDesign();
    this.focusHeading();
  }

  private async saveStepData(step: number) {
    if (step < 3) {
      const business = this.business();
      const updates = [
        { name: this.name.trim(), slug: this.slug.trim() },
        { description: this.description.trim() },
        { logo_url: this.logo() },
      ];
      await firstValueFrom(this.auth.updateBusiness({
        name: business.name, slug: business.slug, description: business.description ?? null,
        logo_url: business.logo_url ?? null, phone: business.phone ?? null, whatsapp: business.whatsapp ?? null,
        welcome_bg_type: business.welcome_bg_type ?? 'image',
        welcome_bg_image: business.welcome_bg_image ?? null, welcome_bg_color: business.welcome_bg_color ?? null,
        ...updates[step],
      }).pipe(takeUntilDestroyed(this.destroyRef)));
    } else if (step === 3 || step === 5) {
      if (step === 3) this.design.setPalette(this.palette());
      else this.design.setTemplate(this.templateKey());
      await firstValueFrom(this.design.saveDesign().pipe(takeUntilDestroyed(this.destroyRef)));
    }
  }

  private focusHeading() {
    afterNextRender(() => this.stepHeading()?.nativeElement.focus(), { injector: this.injector });
  }
}
