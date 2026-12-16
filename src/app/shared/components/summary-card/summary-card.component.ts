import { NgClass } from '@angular/common';
import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-summary-card',
  standalone: true,
  imports: [NgClass],
  template: `
    <article class="kpi-card" [ngClass]="'tone-' + tone">
      <div class="kpi-head">
        <span class="kpi-label">{{ label }}</span>
        <span class="kpi-dot" aria-hidden="true"></span>
      </div>
      <div class="kpi-value tabular-nums">{{ value }}</div>
      <div class="kpi-foot">
        <ng-content></ng-content>
      </div>
    </article>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .kpi-card {
        height: 100%;
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: var(--radius-lg);
        padding: 1.25rem 1.35rem;
        display: flex;
        flex-direction: column;
        gap: 0.45rem;
        box-shadow: 0 1px 2px rgba(20, 28, 24, 0.03), 0 8px 20px -16px rgba(20, 28, 24, 0.08);
        transition: border-color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;
      }
      .kpi-card:hover {
        border-color: var(--border-strong);
        transform: translateY(-2px);
        box-shadow: 0 6px 20px -12px rgba(20, 28, 24, 0.14);
      }
      .kpi-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .kpi-label {
        font-size: 0.76rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--text-muted);
      }
      .kpi-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: var(--accent);
        box-shadow: 0 0 0 4px rgba(22, 48, 36, 0.08);
      }
      .tone-positive .kpi-dot {
        background: var(--emerald);
        box-shadow: 0 0 0 4px rgba(15, 157, 88, 0.14);
      }
      .tone-danger .kpi-dot {
        background: var(--crimson);
        box-shadow: 0 0 0 4px rgba(220, 38, 38, 0.14);
      }
      .tone-warning .kpi-dot {
        background: var(--amber);
        box-shadow: 0 0 0 4px rgba(217, 119, 6, 0.14);
      }
      .tone-neutral .kpi-dot {
        background: var(--forest);
        box-shadow: 0 0 0 4px rgba(22, 48, 36, 0.1);
      }
      .kpi-value {
        font-size: 1.72rem;
        font-weight: 700;
        letter-spacing: -0.025em;
        color: var(--text-primary);
        line-height: 1.2;
      }
      .kpi-foot {
        font-size: 0.82rem;
        color: var(--text-secondary);
        min-height: 1.2rem;
      }
    `
  ]
})
export class SummaryCardComponent {
  @Input({ required: true }) label = '';
  @Input({ required: true }) value = '';
  @Input() tone: 'positive' | 'danger' | 'warning' | 'neutral' = 'neutral';
}
