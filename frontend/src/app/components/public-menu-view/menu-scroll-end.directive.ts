import { Directive, ElementRef, NgZone, OnDestroy, inject } from '@angular/core';

@Directive({ selector: '[appMenuScrollEnd]', standalone: true })
export class MenuScrollEndDirective implements OnDestroy {
  private readonly element = inject(ElementRef<HTMLElement>).nativeElement;
  private readonly onScroll = () => {
    const { scrollTop, clientHeight, scrollHeight, parentElement } = this.element;
    parentElement?.classList.toggle('side-products-at-end', scrollTop + clientHeight >= scrollHeight - 2);
  };

  constructor() {
    inject(NgZone).runOutsideAngular(() =>
      this.element.addEventListener('scroll', this.onScroll, { passive: true }));
  }

  ngOnDestroy(): void {
    this.element.removeEventListener('scroll', this.onScroll);
  }
}
