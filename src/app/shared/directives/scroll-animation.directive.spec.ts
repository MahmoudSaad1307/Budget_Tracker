import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ScrollAnimationDirective } from './scroll-animation.directive';

@Component({
  standalone: true,
  imports: [ScrollAnimationDirective],
  template: `<div [appScrollAnimation]="'zoom-in'" [scrollDelay]="120">Animated</div>`
})
class TestHostComponent {}

describe('ScrollAnimationDirective', () => {
  it('applies animation variant class and transition delay', () => {
    TestBed.configureTestingModule({
      imports: [TestHostComponent]
    });

    const fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();

    const debugEl = fixture.debugElement.query(By.directive(ScrollAnimationDirective));
    const el = debugEl.nativeElement as HTMLElement;

    expect(el.classList.contains('scroll-anim')).toBeTrue();
    expect(el.classList.contains('scroll-anim--zoom-in')).toBeTrue();
    expect(el.style.transitionDelay).toBe('120ms');
  });
});
