import {
  AfterViewInit,
  Directive,
  ElementRef,
  Input,
  OnDestroy,
  OnInit,
  Renderer2,
  inject
} from '@angular/core';

export type ScrollAnimationVariant =
  | 'fade-up'
  | 'fade-down'
  | 'fade-left'
  | 'fade-right'
  | 'zoom-in';

@Directive({
  selector: '[appScrollAnimation]',
  standalone: true
})
export class ScrollAnimationDirective implements OnInit, AfterViewInit, OnDestroy {
  private readonly el = inject(ElementRef<HTMLElement>);
  private readonly renderer = inject(Renderer2);

  @Input('appScrollAnimation') variant: ScrollAnimationVariant | '' = 'fade-up';
  @Input() scrollDelay = 0;

  private observer?: IntersectionObserver;
  private fallbackTimer?: number;
  private rafId?: number;

  ngOnInit(): void {
    const node = this.el.nativeElement;
    const activeVariant = this.variant || 'fade-up';

    this.renderer.addClass(node, 'scroll-anim');
    this.renderer.addClass(node, `scroll-anim--${activeVariant}`);
    if (this.scrollDelay > 0) {
      this.renderer.setStyle(node, 'transition-delay', `${this.scrollDelay}ms`);
    }
  }

  ngAfterViewInit(): void {
    const node = this.el.nativeElement;

    if (typeof IntersectionObserver === 'undefined') {
      this.reveal();
      return;
    }

    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) {
      // Wait one paint frame so the initial hidden state transitions smoothly
      this.rafId = window.requestAnimationFrame(() => {
        this.rafId = window.requestAnimationFrame(() => this.reveal());
      });
      return;
    }

    this.observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (entry.isIntersecting) {
          this.reveal();
          this.observer?.disconnect();
        }
      },
      { threshold: 0, rootMargin: '50px 0px' }
    );

    this.observer.observe(node);

    this.fallbackTimer = window.setTimeout(() => {
      this.reveal();
      this.observer?.disconnect();
    }, 400);
  }

  ngOnDestroy(): void {
    if (this.rafId !== undefined) {
      window.cancelAnimationFrame(this.rafId);
    }
    if (this.fallbackTimer !== undefined) {
      window.clearTimeout(this.fallbackTimer);
    }
    this.observer?.disconnect();
  }

  private reveal(): void {
    this.renderer.addClass(this.el.nativeElement, 'scroll-anim--visible');
  }
}
