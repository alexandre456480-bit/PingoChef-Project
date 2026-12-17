import { AfterViewInit, Component, DestroyRef, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  LucideChartNoAxesColumn, LucideCheck, LucideDynamicIcon, LucideFileText, LucideImage,
  LucideLink2, LucideMinus, LucidePalette, LucideSlidersHorizontal, LucideSparkles, LucideUtensils,
} from '@lucide/angular';
import { ConversionTracking } from './conversion-tracking.service';
import { LandingReveal, LandingRevealDirective } from '../landing/landing-reveal.directive';
import { CAROUSEL_PARTICLES } from '../plans/carousel-particles';

@Component({
  selector: 'app-conversion',
  imports: [FormsModule, RouterLink, LucideDynamicIcon, LandingRevealDirective],
  providers: [ConversionTracking, LandingReveal],
  templateUrl: './conversion.component.html',
  styleUrls: ['./conversion.component.css', '../plans/plans-carousel.css'],
})
export class ConversionComponent implements AfterViewInit {
  readonly tracking = inject(ConversionTracking);
  private readonly destroy = inject(DestroyRef);
  private readonly section = viewChild.required<ElementRef<HTMLElement>>('access');
  private readonly title = viewChild.required<ElementRef<HTMLElement>>('accessTitle');
  private readonly hero = viewChild.required<ElementRef<HTMLElement>>('hero');
  private readonly navbar = viewChild.required<ElementRef<HTMLElement>>('navbar');
  private readonly heroCta = viewChild.required<ElementRef<HTMLElement>>('heroCta');
  readonly heroVisible = signal(true);
  readonly ctaInNavbar = signal(false);
  readonly whatsappUrl = signal('');
  readonly sending = signal(false);
  readonly particles = CAROUSEL_PARTICLES;
  private readonly menuIndex = signal(1);
  private menuSwipeStart?: Touch;
  private readonly menuExamples = [
    'Cardápio Retrô em azul com moldura iluminada',
    'Cardápio Palácio Real com detalhes em roxo e rosa',
    'Cardápio Pixel com paleta verde',
    'Cardápio Izakaya com molduras em neon',
    'Cardápio escuro com detalhes em vidro e vermelho',
    'Cardápio Pixel com paleta verde e detalhes laranja',
  ].map((alt, index) => ({ image: `/landing/conversion-c${index + 1}.webp`, alt, width: 440, height: 978 }));
  readonly menus = computed(() => {
    const count = this.menuExamples.length;
    return this.menuExamples.map((menu, index) => ({
      ...menu,
      offset: (index - this.menuIndex() + count + 2) % count - 2,
    }));
  });
  readonly menuPosition = computed(() => `${this.menuIndex() + 1} de ${this.menuExamples.length}`);
  readonly fields = { name: '', business: '', social: '', city: '' };
  readonly icons = { file: LucideFileText, menu: LucideUtensils, check: LucideCheck, minus: LucideMinus };
  readonly comparison = [
    { title: 'Cardápio convencional', icon: this.icons.file, features: ['Visual genérico', 'Pouca personalidade', 'Atualizações trabalhosas', 'Foco nos preços'] },
    { title: 'Com o PingoChef', icon: this.icons.menu, features: ['Identidade visual própria', 'Experiência visual envolvente', 'Atualizações pelo painel', 'Produtos em destaque', 'Autonomia total'], featured: true },
  ];
  readonly benefits = [
    { title: 'Sua marca, sua identidade', description: 'Combine cores, fontes e templates para criar um cardápio com a cara da casa.', icon: LucidePalette },
    { title: 'Desperte o apetite', description: 'Destaque fotos, pratos especiais e promoções.', icon: LucideImage, desktopOnly: true },
    { title: 'Compartilhe em segundos', description: 'Envie o link ou coloque o QR Code nas mesas. Seus clientes abrem pelo navegador.', icon: LucideLink2, desktopOnly: true },
    { title: 'Conheça seu público', description: 'Veja quais produtos despertam interesse com os dados disponíveis no seu plano.', icon: LucideChartNoAxesColumn },
    { title: 'Controle na palma da mão', description: 'Atualize produtos e preços pelo celular, onde estiver.', icon: LucideSlidersHorizontal },
    { title: 'Liberdade para criar', description: 'Confira o resultado na prévia antes de publicar.', icon: LucideSparkles, desktopOnly: true },
  ];
  readonly questions = [
    ['O teste é realmente gratuito?', 'Sim. Você terá 15 dias gratuitos após a aprovação e ativação do acesso.'],
    ['O que acontece após os 15 dias?', 'Você decide se deseja continuar em um dos planos disponíveis. Sem contratação, não há cobrança automática.'],
    ['Preciso informar meu cartão de crédito?', 'Nenhum cartão é necessário para começar o teste.'],
    ['Por que preciso de um código de acesso?', 'No acesso antecipado, a equipe valida a solicitação e envia um convite individual.'],
    ['Preciso saber programar?', 'Você monta e personaliza o cardápio direto no painel.'],
    ['Meus clientes precisam baixar um aplicativo?', 'O cardápio abre no navegador pelo link ou QR Code.'],
  ];

  moveMenus(direction: number): void {
    const count = this.menuExamples.length;
    this.menuIndex.update(index => (index + direction + count) % count);
  }

  startMenuSwipe(event: TouchEvent): void {
    this.menuSwipeStart = event.touches.length === 1 ? event.touches[0] : undefined;
  }

  endMenuSwipe(event: TouchEvent): void {
    const start = this.menuSwipeStart;
    this.cancelMenuSwipe();
    const end = event.changedTouches[0];
    if (!start || !end || event.touches.length || start.identifier !== end.identifier) return;

    const horizontal = end.clientX - start.clientX;
    const vertical = end.clientY - start.clientY;
    if (Math.abs(horizontal) > Math.max(45, Math.abs(vertical) * 1.35)) {
      this.moveMenus(horizontal < 0 ? 1 : -1);
    }
  }

  cancelMenuSwipe(): void {
    this.menuSwipeStart = undefined;
  }

  openGuide(dialog: HTMLDialogElement, player: HTMLVideoElement): void {
    if (!player.getAttribute('src')) {
      player.src = 'https://jymwfxiufiiepjqxhodh.supabase.co/storage/v1/object/public/pingochef-public-guides/video-guia-do-painel-v1.mp4';
    }
    dialog.showModal();
    void player.play().catch(() => {
      // The native controls remain available if the browser blocks playback.
    });
  }

  ngAfterViewInit(): void {
    const section = this.section().nativeElement;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) this.tracking.record('form_view');
    });
    observer.observe(section);
    const navbarHeight = this.navbar().nativeElement.offsetHeight;
    const heroObserver = new IntersectionObserver(([entry]) => {
      this.heroVisible.set(entry.isIntersecting);
    });
    heroObserver.observe(this.hero().nativeElement);
    // Include content below the viewport so only crossing the navbar changes the CTA state.
    const ctaObserver = new IntersectionObserver(([entry]) => {
      this.ctaInNavbar.set(!entry.isIntersecting && entry.boundingClientRect.bottom < navbarHeight);
    }, { rootMargin: `-${navbarHeight}px 0px ${document.documentElement.scrollHeight}px 0px` });
    ctaObserver.observe(this.heroCta().nativeElement);
    this.tracking.start(section);
    this.destroy.onDestroy(() => {
      observer.disconnect();
      heroObserver.disconnect();
      ctaObserver.disconnect();
    });
  }

  goToForm(event: MouseEvent, source: string): void {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    this.tracking.record('cta_click', source);
    this.title().nativeElement.focus({ preventScroll: true });
    this.section().nativeElement.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    const url = new URL(location.href);
    url.hash = 'solicitar-acesso';
    history.replaceState(history.state, '', url);
  }

  inputChanged(form: NgForm): void {
    if (Object.values(this.fields).some(value => value.trim())) {
      this.tracking.record('form_view');
      this.tracking.record('form_start');
    }
    if (form.valid && this.requiredFieldsFilled()) this.tracking.record('form_complete');
    this.whatsappUrl.set('');
  }

  private requiredFieldsFilled(): boolean {
    return [this.fields.name, this.fields.business, this.fields.city].every(value => !!value.trim());
  }

  submit(form: NgForm): void {
    if (this.sending() || !form.valid || !this.requiredFieldsFilled()) return;
    const { name, business, social, city } = this.fields;
    const singleLine = (value: string) => value.replace(/\s+/g, ' ').trim();
    const text = [
      'Olá, PingoChef! 🐧', '',
      'Gostaria de solicitar meu acesso gratuito de 15 dias à plataforma.', '',
      '*Nome:* ' + singleLine(name),
      '*Estabelecimento:* ' + singleLine(business),
      ...(social.trim() ? ['*Rede social:* ' + singleLine(social)] : []),
      '*Cidade:* ' + singleLine(city), '',
      'Gostaria de receber meu código de acesso antecipado para experimentar o PingoChef.',
    ].join('\n');
    const url = 'https://wa.me/5562981051592?text=' + encodeURIComponent(text);
    this.sending.set(true);
    this.whatsappUrl.set(url);
    this.tracking.record('form_view');
    this.tracking.record('form_start');
    this.tracking.record('form_complete');
    this.tracking.record('whatsapp_click');
    this.tracking.flush();
    window.open(url, '_blank', 'noopener,noreferrer');
    const timer = setTimeout(() => this.sending.set(false), 1200);
    this.destroy.onDestroy(() => clearTimeout(timer));
  }
}
