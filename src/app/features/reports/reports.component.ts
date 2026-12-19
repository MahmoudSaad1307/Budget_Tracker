import { AsyncPipe, CurrencyPipe, DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ChartConfiguration } from 'chart.js';
import { BehaviorSubject, combineLatest, map, switchMap } from 'rxjs';
import { CategoryVariance, MonthlySummary } from '../../core/models/finance.model';
import { GoalService } from '../../core/services/goal.service';
import { NotificationService } from '../../core/services/notification.service';
import { ReportService } from '../../core/services/report.service';
import { ChartCanvasComponent } from '../../shared/components/chart-canvas/chart-canvas.component';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { SummaryCardComponent } from '../../shared/components/summary-card/summary-card.component';
import { ScrollAnimationDirective } from '../../shared/directives/scroll-animation.directive';
import { VarianceLabelPipe } from '../../shared/pipes/variance-label.pipe';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [
    AsyncPipe,
    CurrencyPipe,
    DecimalPipe,
    FormsModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    SummaryCardComponent,
    ProgressBarComponent,
    ChartCanvasComponent,
    ScrollAnimationDirective,
    VarianceLabelPipe
  ],
  template: `
    <div class="page-header" appScrollAnimation="fade-down">
      <div>
        <h1>Financial Reports</h1>
        <p class="page-subtitle">Income vs. expenses, budget variance, and savings progress.</p>
      </div>
      @if (vm$ | async; as vmHeader) {
        <div class="header-actions no-print">
          <input
            type="month"
            class="control-input month-input"
            [ngModel]="selectedMonth()"
            (ngModelChange)="onMonthChange($event)"
          />
          <button
            mat-flat-button
            color="primary"
            type="button"
            matTooltip="Download CSV report for selected month"
            (click)="exportCsv(vmHeader.variances, vmHeader.summary)"
          >
            <mat-icon aria-hidden="true">download</mat-icon>
            Export CSV
          </button>
          <button
            mat-stroked-button
            type="button"
            matTooltip="Print financial report"
            (click)="printReport()"
          >
            <mat-icon aria-hidden="true">print</mat-icon>
            Print
          </button>
        </div>
      }
    </div>

    @if (vm$ | async; as vm) {
      <div class="kpi-grid">
        <app-summary-card
          appScrollAnimation="fade-up"
          [scrollDelay]="0"
          label="Net Cashflow"
          [value]="(vm.summary.netSavings | currency) ?? '$0.00'"
          [tone]="vm.summary.netSavings >= 0 ? 'positive' : 'danger'"
        >
          <span>Savings rate: {{ vm.summary.savingsRate | number: '1.0-1' }}%</span>
        </app-summary-card>

        <app-summary-card
          appScrollAnimation="fade-up"
          [scrollDelay]="80"
          label="Budget Variance"
          [value]="(vm.summary.budgetRemaining | currency) ?? '$0.00'"
          [tone]="vm.summary.budgetRemaining >= 0 ? 'positive' : 'danger'"
        >
          <span>{{ vm.summary.budgetRemaining | varianceLabel }}</span>
        </app-summary-card>

        <app-summary-card
          appScrollAnimation="fade-up"
          [scrollDelay]="160"
          label="Total Goal Funding"
          [value]="(vm.summary.totalGoalSaved | currency) ?? '$0.00'"
          tone="neutral"
        >
          <span>{{ vm.goalCompletionPercent | number: '1.0-0' }}% of {{ vm.summary.totalGoalTarget | currency }}</span>
        </app-summary-card>
      </div>

      <!-- Report 1: Income vs Expenses -->
      <section class="card report-section" appScrollAnimation="fade-up" [scrollDelay]="120">
        <h2 class="card-title">1. Income vs. Expenses (6-Month Trend)</h2>
        <div class="grid-2">
          <app-chart-canvas type="bar" [data]="vm.cashflowChart" [height]="260"></app-chart-canvas>

          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Month</th>
                  <th class="text-right">Income</th>
                  <th class="text-right">Expenses</th>
                  <th class="text-right">Net</th>
                </tr>
              </thead>
              <tbody>
                @for (row of vm.cashflow; track row.month) {
                  <tr>
                    <td>{{ row.label }}</td>
                    <td class="text-right tabular-nums text-positive">{{ row.income | currency }}</td>
                    <td class="text-right tabular-nums text-danger">{{ row.expenses | currency }}</td>
                    <td
                      class="text-right tabular-nums"
                      [class.text-positive]="row.net >= 0"
                      [class.text-danger]="row.net < 0"
                    >
                      {{ row.net | currency }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- Report 2: Budget Variance -->
      <section class="card report-section" appScrollAnimation="fade-up" [scrollDelay]="160">
        <h2 class="card-title">2. Budget Variance ({{ selectedMonth() }})</h2>
        @if (vm.variances.length > 0) {
          <div class="grid-2">
            <app-chart-canvas type="bar" [data]="vm.varianceChart" [height]="260"></app-chart-canvas>

            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th class="text-right">Budgeted</th>
                    <th class="text-right">Actual</th>
                    <th class="text-right">Variance</th>
                  </tr>
                </thead>
                <tbody>
                  @for (v of vm.variances; track v.category) {
                    <tr>
                      <td><strong>{{ v.category }}</strong></td>
                      <td class="text-right tabular-nums">{{ v.budgeted | currency }}</td>
                      <td class="text-right tabular-nums">{{ v.actual | currency }}</td>
                      <td
                        class="text-right tabular-nums"
                        [class.text-positive]="v.variance >= 0"
                        [class.text-danger]="v.variance < 0"
                      >
                        {{ v.variance | varianceLabel }}
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        } @else {
          <div class="empty-state">
            <strong>No budget or expense data for {{ selectedMonth() }}</strong>
            <p>Select another month or add budgets and expenses to view variance.</p>
          </div>
        }
      </section>

      <!-- Report 3: Savings Progress -->
      <section class="card" appScrollAnimation="fade-up" [scrollDelay]="200">
        <h2 class="card-title">3. Savings & Debt Payoff Progress</h2>
        @if (vm.goals.length > 0) {
          <div class="grid-2">
            <app-chart-canvas
              type="bar"
              [data]="vm.goalsChart"
              [options]="horizontalBarOptions"
              [height]="240"
            ></app-chart-canvas>

            <div class="goal-summary-list">
              @for (g of vm.goals; track g.id) {
                <div class="goal-summary-row">
                  <div class="goal-row-head">
                    <strong>{{ g.title }}</strong>
                    <span class="tabular-nums">
                      {{ g.currentAmount | currency }} / {{ g.targetAmount | currency }}
                    </span>
                  </div>
                  <app-progress-bar
                    [percent]="g.targetAmount > 0 ? (g.currentAmount / g.targetAmount) * 100 : 0"
                    mode="goal"
                  ></app-progress-bar>
                </div>
              }
            </div>
          </div>
        } @else {
          <div class="empty-state">
            <strong>No financial goals configured</strong>
            <p>Create goals in the Goals section to track long-term savings progress.</p>
          </div>
        }
      </section>
    }
  `,
  styles: [
    `
      .month-input {
        width: auto;
      }
      .report-section {
        margin-bottom: 1.25rem;
      }
      .goal-summary-list {
        display: flex;
        flex-direction: column;
        gap: 1rem;
        justify-content: center;
      }
      .goal-summary-row {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
      }
      .goal-row-head {
        display: flex;
        justify-content: space-between;
        font-size: 0.88rem;
      }
    `
  ]
})
export class ReportsComponent {
  private readonly reportService = inject(ReportService);
  private readonly goalService = inject(GoalService);
  private readonly notification = inject(NotificationService);

  readonly selectedMonth = signal(this.reportService.getCurrentMonthKey());
  private readonly monthSubject = new BehaviorSubject<string>(this.selectedMonth());

  readonly horizontalBarOptions: ChartConfiguration['options'] = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false
  };

  readonly vm$ = this.monthSubject.pipe(
    switchMap((month) =>
      combineLatest([
        this.reportService.getMonthlySummary$(month),
        this.reportService.getMonthlyCashflowSeries$(6),
        this.reportService.getBudgetVariances$(month),
        this.goalService.items$
      ]).pipe(
        map(([summary, cashflow, variances, goals]) => {
          const cashflowChart: ChartConfiguration['data'] = {
            labels: cashflow.map((c) => c.label),
            datasets: [
              { label: 'Income', data: cashflow.map((c) => c.income), backgroundColor: '#0f9d58', borderRadius: 5 },
              { label: 'Expenses', data: cashflow.map((c) => c.expenses), backgroundColor: '#dc2626', borderRadius: 5 }
            ]
          };

          const varianceChart: ChartConfiguration['data'] = {
            labels: variances.map((v) => v.category),
            datasets: [
              { label: 'Budgeted', data: variances.map((v) => v.budgeted), backgroundColor: '#163024', borderRadius: 5 },
              { label: 'Actual', data: variances.map((v) => v.actual), backgroundColor: '#d97706', borderRadius: 5 }
            ]
          };

          const goalsChart: ChartConfiguration['data'] = {
            labels: goals.map((g) => g.title),
            datasets: [
              { label: 'Saved / Paid', data: goals.map((g) => g.currentAmount), backgroundColor: '#0f9d58', borderRadius: 5 },
              { label: 'Target', data: goals.map((g) => g.targetAmount), backgroundColor: '#cbd5e1', borderRadius: 5 }
            ]
          };

          const goalCompletionPercent =
            summary.totalGoalTarget > 0 ? (summary.totalGoalSaved / summary.totalGoalTarget) * 100 : 0;

          return {
            summary,
            cashflow,
            variances,
            goals,
            cashflowChart,
            varianceChart,
            goalsChart,
            goalCompletionPercent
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

  exportCsv(variances: CategoryVariance[], summary: MonthlySummary): void {
    this.reportService.exportMonthCsv(this.selectedMonth(), variances, summary);
    this.notification.success(`Exported CSV report for ${this.selectedMonth()}.`);
  }

  printReport(): void {
    window.print();
  }
}
