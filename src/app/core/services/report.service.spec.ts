import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { BudgetService } from './budget.service';
import { ExpenseService } from './expense.service';
import { GoalService } from './goal.service';
import { IncomeService } from './income.service';
import { ReportService } from './report.service';

describe('ReportService', () => {
  let reportService: ReportService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        ReportService,
        IncomeService,
        ExpenseService,
        BudgetService,
        GoalService
      ]
    });
    reportService = TestBed.inject(ReportService);
  });

  it('should return current month key in YYYY-MM format', () => {
    expect(reportService.getCurrentMonthKey()).toMatch(/^\d{4}-\d{2}$/);
  });

  it('should emit empty monthly summary when unauthenticated', async () => {
    const summary = await firstValueFrom(reportService.getMonthlySummary$('2026-12'));
    expect(summary.totalIncome).toBe(0);
    expect(summary.totalExpenses).toBe(0);
    expect(summary.netSavings).toBe(0);
  });
});
