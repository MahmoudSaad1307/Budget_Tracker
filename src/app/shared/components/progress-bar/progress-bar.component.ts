import { NgClass } from '@angular/common';
import { Component, Input } from '@angular/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';

@Component({
  selector: 'app-progress-bar',
  standalone: true,
  imports: [NgClass, MatProgressBarModule],
  template: `
    <mat-progress-bar
      class="ledger-progress"
      [ngClass]="barToneClass"
      mode="determinate"
      [value]="clampedPercent"
      [attr.aria-valuenow]="clampedPercent"
      aria-valuemin="0"
      aria-valuemax="100"
    ></mat-progress-bar>
  `,
  styles: [
    `
      .ledger-progress {
        height: 9px !important;
        border-radius: 999px;
        overflow: hidden;
        --mdc-linear-progress-track-height: 9px;
        --mdc-linear-progress-active-indicator-height: 9px;
        --mdc-linear-progress-track-color: var(--surface-muted);
      }
      .fill-healthy {
        --mdc-linear-progress-active-indicator-color: var(--emerald);
      }
      .fill-warning {
        --mdc-linear-progress-active-indicator-color: var(--amber);
      }
      .fill-danger {
        --mdc-linear-progress-active-indicator-color: var(--crimson);
      }
      .fill-goal {
        --mdc-linear-progress-active-indicator-color: var(--forest);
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
