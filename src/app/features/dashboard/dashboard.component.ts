import { AsyncPipe, CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { ChartConfiguration } from 'chart.js';
import { BehaviorSubject, combineLatest, map, switchMap } from 'rxjs';
import { CATEGORY_COLORS, EXPENSE_CATEGORIES } from '../../core/models/finance.model';
import { AuthService } from '../../core/services/auth.service';
import { BudgetService } from '../../core/services/budget.service';
import { ExpenseService } from '../../core/services/expense.service';
import { GoalService } from '../../core/services/goal.service';
import { IncomeService } from '../../core/services/income.service';
import { NotificationService } from '../../core/services/notification.service';
import { ReportService } from '../../core/services/report.service';
import { ChartCanvasComponent } from '../../shared/components/chart-canvas/chart-canvas.component';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { SummaryCardComponent } from '../../shared/components/summary-card/summary-card.component';
import { ScrollAnimationDirective } from '../../shared/directives/scroll-animation.directive';
import { VarianceLabelPipe } from '../../shared/pipes/variance-label.pipe';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    AsyncPipe,
    CurrencyPipe,
    DatePipe,
    DecimalPipe,
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    SummaryCardComponent,
    ProgressBarComponent,
    ChartCanvasComponent,
    ScrollAnimationDirective,
    VarianceLabelPipe
  ],
  template: `
    <div class="page-header" appScrollAnimation="fade-down">
      <div>
        <h1>Financial Overview</h1>
        <p class="page-subtitle">
          Welcome back, {{ (session$ | async)?.user?.name || 'there' }}. Here is your financial snapshot for {{ selectedMonth() }}.
        </p>
      </div>
      <div class="header-actions">
        <input
          type="month"
          class="control-input month-input"
          [ngModel]="selectedMonth()"
          (ngModelChange)="onMonthChange($event)"
        />
        <a mat-flat-button color="primary" routerLink="/expenses/new">
          <mat-icon aria-hidden="true">add</mat-icon>
          Add Expense
        </a>
        <a mat-stroked-button routerLink="/income">
          <mat-icon aria-hidden="true">payments</mat-icon>
          Add Income
        </a>
      </div>
    </div>

    @if (vm$ | async; as vm) {
      @if (vm.isEmptyLedger) {
        <section class="card onboarding-card" appScrollAnimation="zoom-in">
          <div class="onboarding-copy">
            <span class="badge badge-forest">New Account Ready</span>
            <h2>Start building your financial workspace</h2>
            <p>
              Your Firebase profile is active. Add your first income, budget limit, expense, or goal — or load sample data to explore charts and reports right away.
            </p>
          </div>
          <div class="onboarding-actions">
            <a mat-flat-button color="primary" routerLink="/income">+ Add Income</a>
            <a mat-stroked-button routerLink="/budgets">Set Monthly Budgets</a>
            <a mat-button routerLink="/goals">Create Goal</a>
            <button
              mat-stroked-button
              type="button"
              [disabled]="seedingSample()"
              (click)="loadSampleData()"
            >
              <mat-icon aria-hidden="true">auto_awesome</mat-icon>
              {{ seedingSample() ? 'Loading sample...' : 'Load Sample Data' }}
            </button>
          </div>
        </section>
      }

      <div class="kpi-grid">
        <app-summary-card
          appScrollAnimation="fade-up"
          [scrollDelay]="0"
          label="Monthly Income"
          [value]="(vm.summary.totalIncome | currency) ?? '$0.00'"
          tone="positive"
        >
          <span>Inflows in {{ selectedMonth() }}</span>
        </app-summary-card>

        <app-summary-card
          appScrollAnimation="fade-up"
          [scrollDelay]="70"
          label="Monthly Expenses"
          [value]="(vm.summary.totalExpenses | currency) ?? '$0.00'"
          tone="danger"
        >
          <span>{{ vm.summary.budgetRemaining | varianceLabel }}</span>
        </app-summary-card>

        <app-summary-card
          appScrollAnimation="fade-up"
          [scrollDelay]="140"
          label="Net Savings"
          [value]="(vm.summary.netSavings | currency) ?? '$0.00'"
          [tone]="vm.summary.netSavings >= 0 ? 'positive' : 'danger'"
        >
          <span>{{ vm.summary.savingsRate | number: '1.0-1' }}% savings rate</span>
        </app-summary-card>

        <app-summary-card
          appScrollAnimation="fade-up"
          [scrollDelay]="210"
          label="Goals Progress"
          [value]="(vm.summary.totalGoalSaved | currency) ?? '$0.00'"
          tone="neutral"
        >
          <span>of {{ vm.summary.totalGoalTarget | currency }} total target</span>
        </app-summary-card>
      </div>

      <div class="grid-2 charts-row">
        <section class="card" appScrollAnimation="fade-up" [scrollDelay]="120">
          <h2 class="card-title">
            <span>Income vs. Expenses (6 Months)</span>
            <a routerLink="/reports" class="card-link">Full Report →</a>
          </h2>
          <app-chart-canvas type="bar" [data]="vm.cashflowChart" [height]="265"></app-chart-canvas>
        </section>

        <section class="card" appScrollAnimation="zoom-in" [scrollDelay]="200">
          <h2 class="card-title">
            <span>Spending by Category ({{ selectedMonth() }})</span>
            <a routerLink="/budgets" class="card-link">Manage Budgets →</a>
          </h2>
          @if (vm.hasCategorySpend) {
            <app-chart-canvas type="doughnut" [data]="vm.categoryChart" [height]="265"></app-chart-canvas>
          } @else {
            <div class="empty-state">
              <strong>No expenses in {{ selectedMonth() }}</strong>
              <p>Add an expense to see category allocation.</p>
            </div>
          }
        </section>
      </div>

      <div class="grid-2">
        <section class="card" appScrollAnimation="fade-right" [scrollDelay]="100">
          <h2 class="card-title">
            <span>Savings & Debt Goals</span>
            <a routerLink="/goals" class="card-link">View All →</a>
          </h2>
          @if (vm.goals.length > 0) {
            <div class="mini-list">
              @for (goal of vm.goals.slice(0, 4); track goal.id) {
                <div class="goal-row">
                  <div class="goal-row-head">
                    <strong>{{ goal.title }}</strong>
                    <span class="tabular-nums">
                      {{ goal.currentAmount | currency }} / {{ goal.targetAmount | currency }}
                    </span>
                  </div>
                  <app-progress-bar
                    [percent]="goal.targetAmount > 0 ? (goal.currentAmount / goal.targetAmount) * 100 : 0"
                    mode="goal"
                  ></app-progress-bar>
                </div>
              }
            </div>
          } @else {
            <div class="empty-state">
              <strong>No goals created</strong>
              <p>Set a savings target or debt payoff plan.</p>
              <a routerLink="/goals" class="btn btn-secondary btn-sm">Create Goal</a>
            </div>
          }
        </section>

        <section class="card" appScrollAnimation="fade-left" [scrollDelay]="180">
          <h2 class="card-title">
            <span>Recent Expenses</span>
            <a routerLink="/expenses" class="card-link">View All →</a>
          </h2>
          @if (vm.recentExpenses.length > 0) {
            <div class="mini-list">
              @for (exp of vm.recentExpenses; track exp.id) {
                <div class="tx-row">
                  <div>
                    <div class="tx-title">{{ exp.title }}</div>
                    <div class="tx-meta">{{ exp.category }} · {{ exp.date | date: 'mediumDate' }}</div>
                  </div>
                  <div class="tabular-nums text-danger">-{{ exp.amount | currency }}</div>
                </div>
              }
            </div>
          } @else {
            <div class="empty-state">
              <strong>No expenses yet</strong>
              <p>Record your first expense to track cashflow.</p>
            </div>
          }
        </section>
      </div>
    }
  `,
  styles: [
    `
      .month-input {
        width: auto;
      }
      .charts-row {
        margin-bottom: 1.25rem;
      }
      .card-link {
        font-size: 0.82rem;
        font-weight: 600;
        color: var(--forest);
        text-decoration: none;
      }
      .card-link:hover {
        text-decoration: underline;
      }
      .mini-list {
        display: flex;
        flex-direction: column;
        gap: 0.9rem;
      }
      .goal-row {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
      }
      .goal-row-head {
        display: flex;
        justify-content: space-between;
        gap: 0.5rem;
        font-size: 0.88rem;
      }
      .goal-row-head span {
        color: var(--text-secondary);
      }
      .tx-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.75rem;
        padding-bottom: 0.65rem;
        border-bottom: 1px solid var(--border);
      }
      .tx-row:last-child {
        border-bottom: none;
        padding-bottom: 0;
      }
      .tx-title {
        font-weight: 600;
        font-size: 0.9rem;
      }
      .tx-meta {
        font-size: 0.78rem;
        color: var(--text-muted);
      }
      .onboarding-card {
        margin-bottom: 1.25rem;
        background: linear-gradient(135deg, #ffffff 0%, #eef5f1 100%);
        border-color: #cde0d5;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
      }
      .onboarding-copy h2 {
        margin: 0.45rem 0 0.25rem;
        font-size: 1.15rem;
      }
      .onboarding-copy p {
        margin: 0;
        color: var(--text-secondary);
        font-size: 0.88rem;
        max-width: 620px;
      }
      .onboarding-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.55rem;
      }
    `
  ]
})
export class DashboardComponent {
  private readonly authService = inject(AuthService);
  private readonly reportService = inject(ReportService);
  private readonly notification = inject(NotificationService);
  private readonly incomeService = inject(IncomeService);
  private readonly expenseService = inject(ExpenseService);
  private readonly budgetService = inject(BudgetService);
  private readonly goalService = inject(GoalService);

  readonly session$ = this.authService.session$;
  readonly seedingSample = signal(false);
  readonly selectedMonth = signal(this.reportService.getCurrentMonthKey());
  private readonly monthSubject = new BehaviorSubject<string>(this.selectedMonth());

  readonly vm$ = this.monthSubject.pipe(
    switchMap((month) =>
      combineLatest([
        this.reportService.getMonthlySummary$(month),
        this.reportService.getMonthlyCashflowSeries$(6),
        this.reportService.getCategoryBreakdown$(month),
        this.incomeService.items$,
        this.expenseService.items$,
        this.budgetService.items$,
        this.goalService.items$
      ]).pipe(
        map(([summary, cashflow, breakdown, incomes, expenses, budgets, goals]) => {
          const cashflowChart: ChartConfiguration['data'] = {
            labels: cashflow.map((c) => c.label),
            datasets: [
              {
                label: 'Income',
                data: cashflow.map((c) => c.income),
                backgroundColor: '#0f9d58',
                borderRadius: 6
              },
              {
                label: 'Expenses',
                data: cashflow.map((c) => c.expenses),
                backgroundColor: '#dc2626',
                borderRadius: 6
              }
            ]
          };

          const activeCats = EXPENSE_CATEGORIES.filter((cat) => (breakdown[cat] ?? 0) > 0);
          const categoryChart: ChartConfiguration['data'] = {
            labels: activeCats,
            datasets: [
              {
                data: activeCats.map((cat) => breakdown[cat]),
                backgroundColor: activeCats.map((cat) => CATEGORY_COLORS[cat]),
                borderWidth: 2,
                borderColor: '#ffffff'
              }
            ]
          };

          const recentExpenses = expenses.slice(0, 5);
          const isEmptyLedger =
            incomes.length === 0 &&
            expenses.length === 0 &&
            budgets.length === 0 &&
            goals.length === 0;

          return {
            summary,
            cashflowChart,
            categoryChart,
            hasCategorySpend: activeCats.length > 0,
            recentExpenses,
            goals,
            isEmptyLedger
          };
        })
      )
    )
  );

  onMonthChange(month: string): void {
    if (!month) return;
    this.selectedMonth.set(month);
    this.monthSubject.next(month);
  }

  loadSampleData(): void {
    this.seedingSample.set(true);
    this.authService.seedSampleDataForCurrentUser().subscribe({
      next: () => {
        this.incomeService.loadAll().subscribe();
        this.expenseService.loadAll().subscribe();
        this.budgetService.loadAll().subscribe();
        this.goalService.loadAll().subscribe();
        this.seedingSample.set(false);
        this.notification.success('Sample financial data loaded.');
      },
      error: () => {
        this.seedingSample.set(false);
        this.notification.error('Could not load sample data.');
      }
    });
  }
}
