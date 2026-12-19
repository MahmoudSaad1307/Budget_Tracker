import { AsyncPipe, CurrencyPipe, DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { BehaviorSubject, combineLatest, map, switchMap } from 'rxjs';
import {
  CategoryVariance,
  EXPENSE_CATEGORIES,
  ExpenseCategory
} from '../../../core/models/finance.model';
import { BudgetService } from '../../../core/services/budget.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ReportService } from '../../../core/services/report.service';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { ProgressBarComponent } from '../../../shared/components/progress-bar/progress-bar.component';
import { SummaryCardComponent } from '../../../shared/components/summary-card/summary-card.component';
import { ScrollAnimationDirective } from '../../../shared/directives/scroll-animation.directive';
import { VarianceLabelPipe } from '../../../shared/pipes/variance-label.pipe';

@Component({
  selector: 'app-budget-list',
  standalone: true,
  imports: [
    AsyncPipe,
    CurrencyPipe,
    DecimalPipe,
    FormsModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    SummaryCardComponent,
    ProgressBarComponent,
    ConfirmModalComponent,
    ScrollAnimationDirective,
    VarianceLabelPipe
  ],
  template: `
    <div class="page-header" appScrollAnimation="fade-down">
      <div>
        <h1>Monthly Budgets</h1>
        <p class="page-subtitle">Set spending limits by category and track live utilization.</p>
      </div>
      <div class="header-actions">
        <label class="month-picker">
          <span>Month</span>
          <input
            type="month"
            class="control-input"
            [ngModel]="selectedMonth()"
            (ngModelChange)="onMonthChange($event)"
          />
        </label>
      </div>
    </div>

    @if (vm$ | async; as vm) {
      <div class="kpi-grid">
        <app-summary-card
          appScrollAnimation="fade-up"
          [scrollDelay]="0"
          label="Monthly Income"
          [value]="(vm.summary.totalIncome | currency) ?? '$0.00'"
          tone="positive"
        >
          <span>Available cashflow for {{ selectedMonth() }}</span>
        </app-summary-card>

        <app-summary-card
          appScrollAnimation="fade-up"
          [scrollDelay]="80"
          label="Total Budgeted"
          [value]="(vm.summary.totalBudgeted | currency) ?? '$0.00'"
          [tone]="vm.summary.totalBudgeted > vm.summary.totalIncome && vm.summary.totalIncome > 0 ? 'warning' : 'neutral'"
        >
          <span>
            @if (vm.summary.totalIncome > 0) {
              {{ (vm.summary.totalBudgeted / vm.summary.totalIncome) * 100 | number: '1.0-0' }}% of monthly income
            } @else {
              Across {{ vm.budgetRows.length }} categories
            }
          </span>
        </app-summary-card>

        <app-summary-card
          appScrollAnimation="fade-up"
          [scrollDelay]="160"
          label="Actual Spent"
          [value]="(vm.summary.totalExpenses | currency) ?? '$0.00'"
          [tone]="vm.summary.budgetRemaining < 0 ? 'danger' : 'positive'"
        >
          <span>{{ vm.summary.budgetRemaining | varianceLabel }}</span>
        </app-summary-card>
      </div>

      <div class="budget-layout">
        <section class="card" appScrollAnimation="fade-right" [scrollDelay]="80">
          <h2 class="card-title">
            <span>{{ editingCategory() ? 'Update Category Limit' : 'Set Category Budget' }}</span>
          </h2>

          @if (errorMessage()) {
            <div class="alert-error">{{ errorMessage() }}</div>
          }

          <form [formGroup]="form" (ngSubmit)="saveBudget()" class="budget-form">
            <div class="form-field">
              <label for="category">Category</label>
              <select id="category" formControlName="category">
                @for (cat of categories; track cat) {
                  <option [value]="cat">{{ cat }}</option>
                }
              </select>
            </div>

            <div class="form-field">
              <label for="limit">Monthly Limit ($)</label>
              <input id="limit" type="number" min="1" step="10" formControlName="limit" placeholder="500" />
              @if (form.controls.limit.touched && form.controls.limit.invalid) {
                <span class="field-error">Enter a limit of at least $1.</span>
              }
            </div>

            <div class="form-actions">
              @if (editingCategory()) {
                <button mat-button type="button" (click)="cancelEdit()">Cancel</button>
              }
              <button mat-flat-button color="primary" type="submit" [disabled]="saving()">
                <mat-icon aria-hidden="true">save</mat-icon>
                {{ saving() ? 'Saving...' : editingCategory() ? 'Update Limit' : 'Save Budget' }}
              </button>
            </div>
          </form>
        </section>

        <section class="card" appScrollAnimation="fade-left" [scrollDelay]="140">
          <h2 class="card-title">
            <span>Category Breakdown ({{ selectedMonth() }})</span>
            <span class="badge badge-forest">{{ vm.budgetRows.length }} active</span>
          </h2>

          @if (vm.budgetRows.length > 0) {
            <div class="budget-cards">
              @for (row of vm.budgetRows; track row.category; let idx = $index) {
                <article class="budget-item" appScrollAnimation="fade-up" [scrollDelay]="idx * 55">
                  <div class="budget-item-top">
                    <div>
                      <strong>{{ row.category }}</strong>
                      <div class="budget-nums tabular-nums">
                        {{ row.actual | currency }} spent of {{ row.budgeted | currency }}
                      </div>
                    </div>
                    <div class="budget-item-right">
                      <span
                        class="badge"
                        [class.badge-positive]="row.variance >= 0 && row.percentUsed < 80"
                        [class.badge-warning]="row.variance >= 0 && row.percentUsed >= 80"
                        [class.badge-danger]="row.variance < 0"
                      >
                        {{ row.variance | varianceLabel }}
                      </span>
                      <div class="row-actions">
                        <button
                          mat-icon-button
                          type="button"
                          matTooltip="Edit budget limit"
                          aria-label="Edit budget limit"
                          (click)="startEdit(row)"
                        >
                          <mat-icon>edit</mat-icon>
                        </button>
                        @if (row.budgetId) {
                          <button
                            mat-icon-button
                            color="warn"
                            type="button"
                            matTooltip="Remove budget limit"
                            aria-label="Remove budget limit"
                            (click)="confirmDeleteId.set(row.budgetId)"
                          >
                            <mat-icon>delete_outline</mat-icon>
                          </button>
                        }
                      </div>
                    </div>
                  </div>
                  <app-progress-bar [percent]="row.percentUsed" mode="budget"></app-progress-bar>
                </article>
              }
            </div>
          } @else {
            <div class="empty-state">
              <strong>No budgets configured for {{ selectedMonth() }}</strong>
              <p>Use the form on the left to set your first category spending limit.</p>
            </div>
          }
        </section>
      </div>
    }

    <app-confirm-modal
      [open]="confirmDeleteId() !== null"
      title="Remove Budget Limit"
      message="Are you sure you want to remove this category limit for the selected month?"
      confirmLabel="Remove"
      (cancelled)="confirmDeleteId.set(null)"
      (confirmed)="deleteConfirmed()"
    ></app-confirm-modal>
  `,
  styles: [
    `
      .month-picker {
        display: flex;
        align-items: center;
        gap: 0.55rem;
        font-size: 0.85rem;
        font-weight: 600;
        color: var(--text-secondary);
      }
      .month-picker input {
        width: auto;
      }
      .budget-layout {
        display: grid;
        grid-template-columns: 330px 1fr;
        gap: 1.25rem;
        align-items: start;
      }
      @media (max-width: 960px) {
        .budget-layout {
          grid-template-columns: 1fr;
        }
      }
      .budget-form {
        display: flex;
        flex-direction: column;
        gap: 1rem;
      }
      .form-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.5rem;
      }
      .budget-cards {
        display: flex;
        flex-direction: column;
        gap: 1rem;
      }
      .budget-item {
        padding: 1rem;
        border: 1px solid var(--border);
        border-radius: var(--radius-md);
        display: flex;
        flex-direction: column;
        gap: 0.65rem;
      }
      .budget-item-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 0.75rem;
        flex-wrap: wrap;
      }
      .budget-nums {
        font-size: 0.85rem;
        color: var(--text-secondary);
        margin-top: 0.15rem;
      }
      .budget-item-right {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        flex-wrap: wrap;
      }
      .row-actions {
        display: flex;
        gap: 0.35rem;
      }
    `
  ]
})
export class BudgetListComponent {
  private readonly fb = inject(FormBuilder);
  private readonly budgetService = inject(BudgetService);
  private readonly reportService = inject(ReportService);
  private readonly notification = inject(NotificationService);

  readonly categories = EXPENSE_CATEGORIES;
  readonly selectedMonth = signal(this.reportService.getCurrentMonthKey());
  private readonly monthSubject = new BehaviorSubject<string>(this.selectedMonth());

  readonly editingCategory = signal<ExpenseCategory | null>(null);
  readonly saving = signal(false);
  readonly errorMessage = signal('');
  readonly confirmDeleteId = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    category: ['Food' as ExpenseCategory, Validators.required],
    limit: [300, [Validators.required, Validators.min(1)]]
  });

  readonly vm$ = this.monthSubject.pipe(
    switchMap((month) =>
      combineLatest([
        this.reportService.getMonthlySummary$(month),
        this.reportService.getBudgetVariances$(month),
        this.budgetService.items$
      ]).pipe(
        map(([summary, variances, allBudgets]) => {
          const monthBudgets = allBudgets.filter((b) => b.month === month);
          const budgetRows = variances.map((v: CategoryVariance) => {
            const match = monthBudgets.find((b) => b.category === v.category);
            return { ...v, budgetId: match?.id ?? null };
          });
          return { summary, budgetRows };
        })
      )
    )
  );

  onMonthChange(month: string): void {
    if (!month) return;
    this.selectedMonth.set(month);
    this.monthSubject.next(month);
    this.cancelEdit();
  }

  startEdit(row: CategoryVariance): void {
    this.editingCategory.set(row.category);
    this.form.setValue({
      category: row.category,
      limit: row.budgeted > 0 ? row.budgeted : Math.max(100, Math.ceil(row.actual))
    });
  }

  cancelEdit(): void {
    this.editingCategory.set(null);
    this.form.reset({ category: 'Food', limit: 300 });
  }

  saveBudget(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { category, limit } = this.form.getRawValue();
    this.saving.set(true);
    this.errorMessage.set('');

    this.budgetService.upsertBudget(this.selectedMonth(), category, Number(limit)).subscribe({
      next: () => {
        this.saving.set(false);
        this.notification.success(`Saved ${category} budget limit.`);
        this.cancelEdit();
      },
      error: (err) => {
        this.saving.set(false);
        this.errorMessage.set(err?.error?.error || err?.message || 'Failed to save budget.');
      }
    });
  }

  deleteConfirmed(): void {
    const id = this.confirmDeleteId();
    if (!id) return;
    this.budgetService.delete(id).subscribe(() => {
      this.confirmDeleteId.set(null);
      this.notification.success('Budget limit removed.');
    });
  }
}
