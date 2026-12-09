import { AfterViewInit, Component, ElementRef, computed, inject, signal } from '@angular/core';
import { toSignal, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { filter } from 'rxjs';
import {
  LucideArrowLeft, LucideArrowRight, LucideBookOpen, LucideBuilding2, LucideChartNoAxesColumn,
  LucideCircleHelp, LucideDynamicIcon, LucideEye, LucideHouse, LucideLockKeyhole, LucidePalette,
  LucideQrCode, LucideRocket, LucideSearch, LucideSettings, LucideShoppingBag, LucideUtensils,
  type LucideIcon,
} from '@lucide/angular';
import { helpSections } from './help-content';

function words(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

const entries = helpSections.flatMap(section => section.articles.map(article => ({
  section, article,
  search: words([section.title, article.title, article.location, ...article.steps, article.result, article.note].join(' ')),
})));

@Component({
  selector: 'app-help',
  imports: [RouterLink, LucideDynamicIcon],
  templateUrl: './help.component.html',
  styleUrl: './help.component.css',
})
export class HelpComponent implements AfterViewInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly params = toSignal(this.route.paramMap, { requireSync: true });
  protected readonly id = computed(() => this.params().get('artigo'));
  protected readonly entry = computed(() => entries.find(item => item.article.id === this.id()));
  protected readonly query = signal('');
  protected readonly searching = computed(() => !!words(this.query()));
  protected readonly results = computed(() => {
    const tokens = words(this.query()).split(' ').filter(Boolean);
    return tokens.length ? entries.filter(item => tokens.every(token => item.search.includes(token))) : [];
  });
  protected readonly sections = helpSections;
  protected readonly popular = ['publicar-primeira-vez', 'cadastrar-primeiro-produto', 'temas-estilos', 'criar-qr']
    .flatMap(id => entries.filter(item => item.article.id === id));
  protected readonly icons = {
    book: LucideBookOpen, search: LucideSearch, back: LucideArrowLeft, next: LucideArrowRight,
  };
  protected readonly sectionIcons: Record<string, LucideIcon> = {
    'primeiros-passos': LucideRocket, inicio: LucideHouse, menu: LucideUtensils,
    empresa: LucideBuilding2, design: LucidePalette, analytics: LucideChartNoAxesColumn,
    qr: LucideQrCode, publicacao: LucideEye, configuracoes: LucideSettings,
    conta: LucideLockKeyhole, cliente: LucideShoppingBag, duvidas: LucideCircleHelp,
  };

  constructor() {
    this.router.events.pipe(filter(event => event instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => {
        this.updateTitle();
        requestAnimationFrame(() => {
          this.host.nativeElement.querySelector<HTMLElement>('h1')?.focus();
        });
      });
  }

  ngAfterViewInit(): void {
    this.updateTitle();
  }

  private updateTitle(): void {
    this.title.setTitle(`${this.entry()?.article.title ?? 'Guias de ajuda'} | PingoChef`);
  }

}
