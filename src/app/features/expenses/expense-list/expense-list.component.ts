import { AsyncPipe, CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { BehaviorSubject, combineLatest, map } from 'rxjs';
import { EXPENSE_CATEGORIES, Expense } from '../../../core/models/finance.model';
import { ExpenseService } from '../../../core/services/expense.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { SummaryCardComponent } from '../../../shared/components/summary-card/summary-card.component';
import { ScrollAnimationDirective } from '../../../shared/directives/scroll-animation.directive';

@Component({
  selector: 'app-expense-list',
  standalone: true,
  imports: [
    AsyncPipe,
    CurrencyPipe,
    DatePipe,
    FormsModule,
    RouterLink,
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
        <h1>Expenses</h1>
        <p class="page-subtitle">Categorize purchases and manage recurring bills.</p>
      </div>
      <div class="header-actions">
        <a mat-flat-button color="primary" routerLink="/expenses/new">
          <mat-icon aria-hidden="true">add</mat-icon>
          Add Expense
        </a>
      </div>
    </div>

    @if (vm$ | async; as vm) {
      <div class="kpi-grid">
        <app-summary-card
          appScrollAnimation="fade-up"
          [scrollDelay]="0"
          label="Filtered Total"
          [value]="(vm.totalFiltered | currency) ?? '$0.00'"
          tone="danger"
        >
          <span>{{ vm.filtered.length }} matching expense(s)</span>
        </app-summary-card>

        <app-summary-card
          appScrollAnimation="fade-up"
          [scrollDelay]="80"
          label="Recurring Expenses"
          [value]="(vm.recurringTotal | currency) ?? '$0.00'"
          tone="warning"
        >
          <span>{{ vm.recurringCount }} recurring item(s)</span>
        </app-summary-card>
      </div>

      <section class="card filters-card" appScrollAnimation="fade-up" [scrollDelay]="140">
        <div class="filters-row">
          <input
            type="search"
            class="control-input"
            placeholder="Search by title or notes..."
            [ngModel]="search()"
            (ngModelChange)="updateFilter('search', $event)"
          />

          <select
            class="control-input"
            [ngModel]="categoryFilter()"
            (ngModelChange)="updateFilter('category', $event)"
          >
            <option value="ALL">All Categories</option>
            @for (cat of categories; track cat) {
              <option [value]="cat">{{ cat }}</option>
            }
          </select>

          <input
            type="month"
            class="control-input"
            [ngModel]="monthFilter()"
            (ngModelChange)="updateFilter('month', $event)"
          />

          <label class="checkbox-row recurring-filter">
            <input
              type="checkbox"
              [ngModel]="recurringOnly()"
              (ngModelChange)="updateFilter('recurring', $event)"
            />
            <span>Recurring only</span>
          </label>
        </div>
      </section>

      <section class="card table-card" appScrollAnimation="fade-up" [scrollDelay]="200">
        @if (vm.filtered.length > 0) {
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Expense</th>
                  <th>Category</th>
                  <th>Schedule</th>
                  <th class="text-right">Amount</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (exp of vm.filtered; track exp.id) {
                  <tr>
                    <td class="tabular-nums">{{ exp.date | date: 'mediumDate' }}</td>
                    <td>
                      <div class="item-title">{{ exp.title }}</div>
                      @if (exp.notes) {
                        <div class="item-notes">{{ exp.notes }}</div>
                      }
                    </td>
                    <td>
                      <span class="badge badge-forest">{{ exp.category }}</span>
                    </td>
                    <td>
                      @if (exp.isRecurring) {
                        <span class="badge badge-warning">Recurring · {{ exp.frequency || 'monthly' }}</span>
                      } @else {
                        <span class="badge">One-time</span>
                      }
                    </td>
                    <td class="text-right tabular-nums text-danger">
                      -{{ exp.amount | currency }}
                    </td>
                    <td class="text-right">
                      <div class="table-actions">
                        <a
                          mat-icon-button
                          [routerLink]="['/expenses', exp.id, 'edit']"
                          matTooltip="Edit expense"
                          aria-label="Edit expense"
                        >
                          <mat-icon>edit</mat-icon>
                        </a>
                        <button
                          mat-icon-button
                          color="warn"
                          type="button"
                          matTooltip="Delete expense"
                          aria-label="Delete expense"
                          (click)="confirmDeleteId.set(exp.id || null)"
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
            <strong>No expenses found</strong>
            <p>Try clearing your filters or record a new expense.</p>
            <a mat-flat-button color="primary" routerLink="/expenses/new">Add First Expense</a>
          </div>
        }
      </section>
    }

    <app-confirm-modal
      [open]="confirmDeleteId() !== null"
      title="Delete Expense"
      message="This expense record will be permanently deleted."
      (cancelled)="confirmDeleteId.set(null)"
      (confirmed)="deleteConfirmed()"
    ></app-confirm-modal>
  `,
  styles: [
    `
      .filters-card {
        margin-bottom: 1.25rem;
      }
      .filters-row {
        display: grid;
        grid-template-columns: 2fr 1.2fr 1fr auto;
        gap: 0.75rem;
        align-items: center;
      }
      @media (max-width: 860px) {
        .filters-row {
          grid-template-columns: 1fr;
        }
      }
      .recurring-filter {
        white-space: nowrap;
        padding: 0 0.25rem;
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
export class ExpenseListComponent {
  private readonly expenseService = inject(ExpenseService);
  private readonly notification = inject(NotificationService);

  readonly categories = EXPENSE_CATEGORIES;
  readonly search = signal('');
  readonly categoryFilter = signal('ALL');
  readonly monthFilter = signal('');
  readonly recurringOnly = signal(false);
  readonly confirmDeleteId = signal<string | null>(null);

  private readonly filtersSubject = new BehaviorSubject({
    search: '',
    category: 'ALL',
    month: '',
    recurring: false
  });

  readonly vm$ = combineLatest([this.expenseService.items$, this.filtersSubject]).pipe(
    map(([expenses, f]) => {
      const q = f.search.trim().toLowerCase();
      const filtered = expenses.filter((e: Expense) => {
        if (f.category !== 'ALL' && e.category !== f.category) return false;
        if (f.month && !e.date.startsWith(f.month)) return false;
        if (f.recurring && !e.isRecurring) return false;
        if (q && !e.title.toLowerCase().includes(q) && !(e.notes ?? '').toLowerCase().includes(q)) {
          return false;
        }
        return true;
      });

      const totalFiltered = filtered.reduce((sum, e) => sum + Number(e.amount), 0);
      const recurringItems = filtered.filter((e) => e.isRecurring);
      const recurringTotal = recurringItems.reduce((sum, e) => sum + Number(e.amount), 0);

      return {
        filtered,
        totalFiltered,
        recurringCount: recurringItems.length,
        recurringTotal
      };
    })
  );

  updateFilter(key: 'search' | 'category' | 'month' | 'recurring', value: string | boolean): void {
    if (key === 'search') this.search.set(String(value));
    if (key === 'category') this.categoryFilter.set(String(value));
    if (key === 'month') this.monthFilter.set(String(value));
    if (key === 'recurring') this.recurringOnly.set(Boolean(value));

    this.filtersSubject.next({
      search: this.search(),
      category: this.categoryFilter(),
      month: this.monthFilter(),
      recurring: this.recurringOnly()
    });
  }

  deleteConfirmed(): void {
    const id = this.confirmDeleteId();
    if (!id) return;
    this.expenseService.delete(id).subscribe(() => {
      this.confirmDeleteId.set(null);
      this.notification.success('Expense deleted.');
    });
  }
}
