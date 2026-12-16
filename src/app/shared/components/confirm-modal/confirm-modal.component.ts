import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-confirm-modal',
  standalone: true,
  template: `
    @if (open) {
      <div class="modal-backdrop" (click)="cancelled.emit()">
        <div class="modal-card" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <h3>{{ title }}</h3>
          <p>{{ message }}</p>
          <div class="modal-actions">
            <button type="button" class="btn btn-ghost" (click)="cancelled.emit()">Cancel</button>
            <button type="button" class="btn btn-danger" (click)="confirmed.emit()">
              {{ confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .modal-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(16, 28, 22, 0.45);
        backdrop-filter: blur(2px);
        display: grid;
        place-items: center;
        padding: 1rem;
        z-index: 1000;
      }
      .modal-card {
        width: 100%;
        max-width: 400px;
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: var(--radius-lg);
        padding: 1.5rem;
        box-shadow: var(--shadow-lg);
      }
      .modal-card h3 {
        margin: 0 0 0.5rem;
        font-size: 1.1rem;
      }
      .modal-card p {
        margin: 0 0 1.25rem;
        color: var(--text-secondary);
        font-size: 0.92rem;
      }
      .modal-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.65rem;
      }
    `
  ]
})
export class ConfirmModalComponent {
  @Input() open = false;
  @Input() title = 'Confirm Action';
  @Input() message = 'Are you sure you want to continue?';
  @Input() confirmLabel = 'Delete';
  @Output() confirmed = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();
}
