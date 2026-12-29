import { AfterViewInit, Component, DestroyRef, ElementRef, OnInit, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LucideCheck, LucideChevronLeft, LucideChevronRight, LucideCircleOff, LucideDynamicIcon, LucideSearch, LucideX } from '@lucide/angular';
import { EMOJI_GROUPS, EmojiRecord, emojiEntries, emojiIcon } from '../../constants/emoji-catalog';
import { HOME_ICON_SECTIONS, HomeIconChoice } from '../../constants/home-icons';
import { MenuHomeIconComponent } from '../menu-home-icon/menu-home-icon.component';
import { MenuSymbolComponent } from '../menu-symbol/menu-symbol.component';
import { IconOption, LibraryStyle, classicGroups, collections, iconOption, libraryVariant, normalizeIconQuery, searchIcons } from './icon-library-search';

const PAGE_SIZE = 40;

@Component({
  selector: 'app-icon-library',
  imports: [LucideDynamicIcon, NgTemplateOutlet, MenuHomeIconComponent, MenuSymbolComponent],
  templateUrl: './icon-library.component.html',
  styleUrl: './icon-library.component.css',
})
export class IconLibraryComponent implements OnInit, AfterViewInit {
  readonly context = input.required<string>();
  readonly initial = input<HomeIconChoice>();
  readonly homeSection = input<typeof HOME_ICON_SECTIONS[number]['key']>();
  readonly dismissed = output<void>();
  readonly selection = output<{ key: HomeIconChoice; label: string }>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly search = viewChild.required<ElementRef<HTMLInputElement>>('search');
  private readonly resultsHeading = viewChild.required<ElementRef<HTMLElement>>('resultsHeading');
  private readonly scrollArea = viewChild<ElementRef<HTMLElement>>('scrollArea');
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);

  readonly icons = { LucideCheck, LucideChevronLeft, LucideChevronRight, LucideCircleOff, LucideSearch, LucideX };
  readonly styles = [['outline', 'Contorno'], ['flat', 'Colorido'], ['classic', 'Clássicos']] as const;
  readonly style = signal<LibraryStyle>('outline');
  readonly query = signal('');
  readonly collection = signal('all');
  readonly classicGroup = signal('all');
  readonly classicType = signal('all');
  readonly emojiGroup = signal('all');
  readonly page = signal(0);
  readonly selected = signal<HomeIconChoice>(undefined);
  readonly notice = signal('');
  readonly emojiState = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  private readonly emojis = signal<IconOption[]>([]);

  readonly emojiGroups = EMOJI_GROUPS;
  readonly showEmojis = computed(() => this.style() === 'classic' && this.classicGroup() === 'emoji');
  readonly filters = computed(() => this.style() !== 'classic' ? collections : [
    ...classicGroups.map(group => [group, group] as const), ...(this.homeSection() ? [['emoji', 'Emojis']] as const : []),
  ]);
  readonly activeFilter = computed(() => this.style() === 'classic' ? this.classicGroup() : this.collection());
  readonly filtered = computed(() => {
    if (!this.showEmojis()) {
      const matches = searchIcons(this.style(), this.activeFilter(), this.query());
      const type = this.classicType();
      return this.style() === 'classic' && type !== 'all' ? matches.filter(item => item.type === type) : matches;
    }
    const terms = normalizeIconQuery(this.query()).split(' ').filter(Boolean);
    return this.emojis().filter(item =>
      (this.emojiGroup() === 'all' || item.collections.includes(this.emojiGroup())) &&
      terms.every(term => item.aliases.some(value => value.includes(term))));
  });
  readonly suggested = computed(() => this.query().trim() || this.activeFilter() !== 'all' || this.style() === 'classic'
    ? [] : searchIcons(this.style(), 'all', this.context(), true).slice(0, 4));
  readonly visible = computed(() => this.filtered().slice(this.page() * PAGE_SIZE, (this.page() + 1) * PAGE_SIZE));
  readonly pages = computed(() => Math.max(1, Math.ceil(this.filtered().length / PAGE_SIZE)));
  readonly label = computed(() => {
    const key = this.selected();
    if (key === undefined) return this.homeSection() ? 'Padrão do PingoChef' : 'Escolha um ícone';
    if (key === null) return 'Sem ícone';
    return iconOption(key)?.label ?? this.emojis().find(item => item.id === key)?.label ??
      emojiIcon(key)?.name ?? 'Ícone atual';
  });

  ngOnInit(): void {
    const key = this.initial();
    this.selected.set(key);
    if (key?.startsWith('2d-gastro-flat-')) this.style.set('flat');
    if (key?.startsWith('emoji-') && this.homeSection()) {
      this.style.set('classic');
      this.selectFilter('emoji');
    }
  }

  ngAfterViewInit(): void {
    const dialog = this.dialog().nativeElement;
    const browser = dialog.ownerDocument.defaultView;
    const viewport = browser?.visualViewport;
    if (browser && viewport) {
      const fitViewport = () => {
        const keyboardInset = Math.max(0, browser.innerHeight - viewport.height - viewport.offsetTop);
        dialog.style.setProperty('--keyboard-inset', `${viewport.scale === 1 ? keyboardInset : 0}px`);
      };
      viewport.addEventListener('resize', fitViewport);
      viewport.addEventListener('scroll', fitViewport);
      this.destroyRef.onDestroy(() => {
        viewport.removeEventListener('resize', fitViewport);
        viewport.removeEventListener('scroll', fitViewport);
      });
    }
    dialog.showModal();
    this.search().nativeElement.focus({ preventScroll: true });
  }

  setStyle(style: LibraryStyle): void {
    const previous = this.style();
    if (previous === style) return;
    this.style.set(style);
    this.notice.set('');
    this.resetPage();
    const concept = iconOption(this.selected())?.concept;
    if (!concept || style === 'classic' || previous === 'classic') return;
    const equivalent = libraryVariant(concept, style);
    if (equivalent) this.selected.set(equivalent);
    else this.notice.set('Este ícone só tem contorno. Você pode mantê-lo ou escolher outro.');
  }

  selectFilter(key: string): void {
    (this.style() === 'classic' ? this.classicGroup : this.collection).set(key);
    this.resetPage();
    if (this.showEmojis()) this.loadEmojis();
  }

  setQuery(value: string): void {
    this.query.set(value);
    this.resetPage();
  }

  resetPage(): void {
    this.page.set(0);
    this.scrollArea()?.nativeElement.scrollTo({ top: 0 });
  }

  clearFilters(): void {
    this.setQuery('');
    this.selectFilter('all');
    this.classicType.set('all');
    this.emojiGroup.set('all');
    this.search().nativeElement.focus();
  }

  changePage(index: number): void {
    this.page.set(index);
    this.scrollArea()?.nativeElement.scrollTo({ top: this.resultsHeading().nativeElement.offsetTop });
    this.resultsHeading().nativeElement.focus({ preventScroll: true });
  }

  choose(key: HomeIconChoice): void {
    this.selected.set(key);
    this.notice.set('');
  }

  apply(): void {
    this.dialog().nativeElement.close();
    this.selection.emit({ key: this.selected(), label: this.label() });
  }

  close(): void {
    this.dialog().nativeElement.close();
    this.dismissed.emit();
  }

  closeOnBackdrop(event: MouseEvent): void {
    if (event.target !== event.currentTarget) return;
    const bounds = this.dialog().nativeElement.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) this.close();
  }

  loadEmojis(): void {
    if (this.emojiState() === 'ready' || this.emojiState() === 'loading') return;
    this.emojiState.set('loading');
    this.http.get<EmojiRecord[]>('/assets/catalog/emojis-pt.json').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: records => {
        this.emojis.set(emojiEntries(records).map(item => ({
          id: item.id, label: item.name, type: '2d', collections: [String(item.emojiGroup)],
          aliases: [item.name, ...item.tags].map(normalizeIconQuery),
        })));
        this.emojiState.set('ready');
      },
      error: () => this.emojiState.set('error'),
    });
  }
}
