import { AsyncPipe, CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { map } from 'rxjs';
import { Income } from '../../../core/models/finance.model';
import { IncomeService } from '../../../core/services/income.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ReportService } from '../../../core/services/report.service';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { SummaryCardComponent } from '../../../shared/components/summary-card/summary-card.component';
import { ScrollAnimationDirective } from '../../../shared/directives/scroll-animation.directive';

@Component({
  selector: 'app-income-list',
  standalone: true,
  imports: [
    AsyncPipe,
    CurrencyPipe,
    DatePipe,
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    SummaryCardComponent,
    ConfirmModalComponent,
    ScrollAnimationDirective
  ],
  template: `
    <div class="page-header" appScrollAnimation="fade-down">
      <div>
        <h1>Income Sources</h1>
        <p class="page-subtitle">Track salary, freelance work, and recurring inflows.</p>
      </div>
    </div>

    @if (vm$ | async; as vm) {
      <div class="kpi-grid">
        <app-summary-card
          appScrollAnimation="fade-up"
          [scrollDelay]="0"
          label="This Month's Income"
          [value]="(vm.currentMonthTotal | currency) ?? '$0.00'"
          tone="positive"
        >
          <span>For {{ currentMonth }}</span>
        </app-summary-card>

        <app-summary-card
          appScrollAnimation="fade-up"
          [scrollDelay]="80"
          label="All Recorded Income"
          [value]="(vm.allTimeTotal | currency) ?? '$0.00'"
          tone="neutral"
        >
          <span>{{ vm.items.length }} recorded entry/entries</span>
        </app-summary-card>
      </div>

      <div class="income-layout">
        <section class="card" appScrollAnimation="fade-right" [scrollDelay]="100">
          <h2 class="card-title">{{ editingId() ? 'Edit Income' : 'Add Income Source' }}</h2>

          @if (errorMessage()) {
            <div class="alert-error">{{ errorMessage() }}</div>
          }

          <form [formGroup]="form" (ngSubmit)="saveIncome()" class="income-form">
            <div class="form-field">
              <label for="source">Income Source</label>
              <input id="source" type="text" formControlName="source" placeholder="e.g. Monthly Salary" />
              @if (form.controls.source.touched && form.controls.source.invalid) {
                <span class="field-error">Source name is required.</span>
              }
            </div>

            <div class="form-field">
              <label for="amount">Amount ($)</label>
              <input id="amount" type="number" step="0.01" min="0.01" formControlName="amount" placeholder="0.00" />
              @if (form.controls.amount.touched && form.controls.amount.invalid) {
                <span class="field-error">Enter an amount greater than 0.</span>
              }
            </div>

            <div class="form-field">
              <label for="date">Date Received</label>
              <input id="date" type="date" formControlName="date" />
              @if (form.controls.date.touched && form.controls.date.invalid) {
                <span class="field-error">Date is required.</span>
              }
            </div>

            <label class="checkbox-row">
              <input type="checkbox" formControlName="isRecurring" />
              <span>Recurring monthly source</span>
            </label>

            <div class="form-field">
              <label for="notes">Notes (Optional)</label>
              <input id="notes" type="text" formControlName="notes" placeholder="Optional details" />
            </div>

            <div class="form-actions">
              @if (editingId()) {
                <button mat-button type="button" (click)="cancelEdit()">Cancel</button>
              }
              <button mat-flat-button color="primary" type="submit" [disabled]="saving()">
                <mat-icon aria-hidden="true">save</mat-icon>
                {{ saving() ? 'Saving...' : editingId() ? 'Update Income' : 'Add Income' }}
              </button>
            </div>
          </form>
        </section>

        <section class="card" appScrollAnimation="fade-left" [scrollDelay]="160">
          <h2 class="card-title">
            <span>Income History</span>
            <span class="badge badge-positive">{{ vm.items.length }} entries</span>
          </h2>

          @if (vm.items.length > 0) {
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Source</th>
                    <th>Type</th>
                    <th class="text-right">Amount</th>
                    <th class="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @for (item of vm.items; track item.id) {
                    <tr>
                      <td class="tabular-nums">{{ item.date | date: 'mediumDate' }}</td>
                      <td>
                        <div class="item-title">{{ item.source }}</div>
                        @if (item.notes) {
                          <div class="item-notes">{{ item.notes }}</div>
                        }
                      </td>
                      <td>
                        @if (item.isRecurring) {
                          <span class="badge badge-forest">Recurring</span>
                        } @else {
                          <span class="badge">One-time</span>
                        }
                      </td>
                      <td class="text-right tabular-nums text-positive">+{{ item.amount | currency }}</td>
                      <td class="text-right">
                        <div class="table-actions">
                          <button
                            mat-icon-button
                            type="button"
                            matTooltip="Edit income"
                            aria-label="Edit income"
                            (click)="startEdit(item)"
                          >
                            <mat-icon>edit</mat-icon>
                          </button>
                          <button
                            mat-icon-button
                            color="warn"
                            type="button"
                            matTooltip="Delete income"
                            aria-label="Delete income"
                            (click)="confirmDeleteId.set(item.id || null)"
                          >
                            <mat-icon>delete_outline</mat-icon>
                          </button>
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <div class="empty-state">
              <strong>No income recorded yet</strong>
              <p>Add your salary or side income using the form on the left.</p>
            </div>
          }
        </section>
      </div>
    }

    <app-confirm-modal
      [open]="confirmDeleteId() !== null"
      title="Delete Income Record"
      message="Are you sure you want to remove this income entry?"
      (cancelled)="confirmDeleteId.set(null)"
      (confirmed)="deleteConfirmed()"
    ></app-confirm-modal>
  `,
  styles: [
    `
      .income-layout {
        display: grid;
        grid-template-columns: 340px 1fr;
        gap: 1.25rem;
        align-items: start;
      }
      @media (max-width: 960px) {
        .income-layout {
          grid-template-columns: 1fr;
        }
      }
      .income-form {
        display: flex;
        flex-direction: column;
        gap: 0.95rem;
      }
      .form-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.5rem;
      }
      .item-title {
        font-weight: 600;
      }
      .item-notes {
        font-size: 0.78rem;
        color: var(--text-muted);
      }
      .table-actions {
        display: inline-flex;
        gap: 0.35rem;
      }
    `
  ]
})
export class IncomeListComponent {
  private readonly fb = inject(FormBuilder);
  private readonly incomeService = inject(IncomeService);
  private readonly reportService = inject(ReportService);
  private readonly notification = inject(NotificationService);

  readonly currentMonth = this.reportService.getCurrentMonthKey();
  readonly editingId = signal<string | null>(null);
  readonly saving = signal(false);
  readonly errorMessage = signal('');
  readonly confirmDeleteId = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    source: ['', [Validators.required, Validators.minLength(2)]],
    amount: [0, [Validators.required, Validators.min(0.01)]],
    date: [new Date().toISOString().slice(0, 10), Validators.required],
    isRecurring: [true],
    notes: ['']
  });

  readonly vm$ = this.incomeService.items$.pipe(
    map((items) => {
      const currentMonthTotal = items
        .filter((i) => i.date.startsWith(this.currentMonth))
        .reduce((sum, i) => sum + Number(i.amount), 0);
      const allTimeTotal = items.reduce((sum, i) => sum + Number(i.amount), 0);
      return { items, currentMonthTotal, allTimeTotal };
    })
  );

  startEdit(item: Income): void {
    this.editingId.set(item.id ?? null);
    this.form.patchValue({
      source: item.source,
      amount: item.amount,
      date: item.date,
      isRecurring: item.isRecurring,
      notes: item.notes || ''
    });
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.form.reset({
      source: '',
      amount: 0,
      date: new Date().toISOString().slice(0, 10),
      isRecurring: true,
      notes: ''
    });
  }

  saveIncome(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const payload = {
      source: raw.source.trim(),
      amount: Number(raw.amount),
      date: raw.date,
      isRecurring: raw.isRecurring,
      notes: raw.notes.trim() || undefined
    };

    this.saving.set(true);
    this.errorMessage.set('');
    const id = this.editingId();
    const req$ = id ? this.incomeService.update(id, payload) : this.incomeService.create(payload);

    req$.subscribe({
      next: () => {
        this.saving.set(false);
        this.notification.success(id ? 'Income updated.' : 'Income added.');
        this.cancelEdit();
      },
      error: (err) => {
        this.saving.set(false);
        this.errorMessage.set(err?.error?.error || err?.message || 'Failed to save income.');
      }
    });
  }

  deleteConfirmed(): void {
    const id = this.confirmDeleteId();
    if (!id) return;
    this.incomeService.delete(id).subscribe(() => {
      this.confirmDeleteId.set(null);
      this.notification.success('Income record deleted.');
    });
  }
}
