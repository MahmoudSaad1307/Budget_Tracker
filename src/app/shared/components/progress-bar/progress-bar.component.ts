import { NgClass, NgStyle } from '@angular/common';
import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-progress-bar',
  standalone: true,
  imports: [NgClass, NgStyle],
  template: `
    <div class="progress-track" role="progressbar" [attr.aria-valuenow]="clampedPercent" aria-valuemin="0" aria-valuemax="100">
      <div
        class="progress-fill"
        [ngClass]="barToneClass"
        [ngStyle]="{ width: clampedPercent + '%' }"
      ></div>
    </div>
  `,
  styles: [
    `
      .progress-track {
        width: 100%;
        height: 9px;
        background: var(--surface-muted);
        border-radius: 999px;
        overflow: hidden;
      }
      .progress-fill {
        height: 100%;
        border-radius: 999px;
        transition: width 0.35s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .fill-healthy {
        background: var(--emerald);
      }
      .fill-warning {
        background: var(--amber);
      }
      .fill-danger {
        background: var(--crimson);
      }
      .fill-goal {
        background: var(--forest);
      }
    `
  ]
})
export class ProgressBarComponent {
  @Input() percent = 0;
  @Input() mode: 'budget' | 'goal' = 'budget';

  get clampedPercent(): number {
    return Math.min(100, Math.max(0, Math.round(this.percent)));
  }

  get barToneClass(): string {
    if (this.mode === 'goal') {
      return this.percent >= 100 ? 'fill-healthy' : 'fill-goal';
    }
    if (this.percent > 100) return 'fill-danger';
    if (this.percent >= 80) return 'fill-warning';
    return 'fill-healthy';
  }
}
