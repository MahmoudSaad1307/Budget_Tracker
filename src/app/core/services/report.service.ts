import { Injectable, inject } from '@angular/core';
import { Observable, combineLatest, map } from 'rxjs';
import {
  CategoryVariance,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  MonthlyCashflow,
  MonthlySummary
} from '../models/finance.model';
import { BudgetService } from './budget.service';
import { ExpenseService } from './expense.service';
import { GoalService } from './goal.service';
import { IncomeService } from './income.service';

@Injectable({
  providedIn: 'root'
})
export class ReportService {
  private readonly incomeService = inject(IncomeService);
  private readonly expenseService = inject(ExpenseService);
  private readonly budgetService = inject(BudgetService);
  private readonly goalService = inject(GoalService);

  getCurrentMonthKey(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  getMonthlySummary$(month: string): Observable<MonthlySummary> {
    return combineLatest([
      this.incomeService.items$,
      this.expenseService.items$,
      this.budgetService.items$,
      this.goalService.items$
    ]).pipe(
      map(([incomes, expenses, budgets, goals]) => {
        const totalIncome = incomes
          .filter((i) => i.date.startsWith(month))
          .reduce((sum, i) => sum + Number(i.amount), 0);

        const totalExpenses = expenses
          .filter((e) => e.date.startsWith(month))
          .reduce((sum, e) => sum + Number(e.amount), 0);

        const totalBudgeted = budgets
          .filter((b) => b.month === month)
          .reduce((sum, b) => sum + Number(b.limit), 0);

        const totalGoalSaved = goals.reduce((sum, g) => sum + Number(g.currentAmount), 0);
        const totalGoalTarget = goals.reduce((sum, g) => sum + Number(g.targetAmount), 0);

        const netSavings = totalIncome - totalExpenses;
        const savingsRate = totalIncome > 0 ? (netSavings / totalIncome) * 100 : 0;

        return {
          month,
          totalIncome,
          totalExpenses,
          netSavings,
          savingsRate,
          totalBudgeted,
          budgetRemaining: totalBudgeted - totalExpenses,
          totalGoalSaved,
          totalGoalTarget
        };
      })
    );
  }

  getCategoryBreakdown$(month: string): Observable<Record<ExpenseCategory, number>> {
    return this.expenseService.items$.pipe(
      map((expenses) => {
        const totals = EXPENSE_CATEGORIES.reduce(
          (acc, cat) => ({ ...acc, [cat]: 0 }),
          {} as Record<ExpenseCategory, number>
        );
        for (const exp of expenses) {
          if (exp.date.startsWith(month)) {
            totals[exp.category] = (totals[exp.category] ?? 0) + Number(exp.amount);
          }
        }
        return totals;
      })
    );
  }

  getBudgetVariances$(month: string): Observable<CategoryVariance[]> {
    return combineLatest([this.budgetService.items$, this.expenseService.items$]).pipe(
      map(([budgets, expenses]) => {
        const monthBudgets = budgets.filter((b) => b.month === month);
        const monthExpenses = expenses.filter((e) => e.date.startsWith(month));

        const activeCategories = new Set<ExpenseCategory>([
          ...monthBudgets.map((b) => b.category),
          ...monthExpenses.map((e) => e.category)
        ]);

        return Array.from(activeCategories)
          .map((category) => {
            const budgeted = monthBudgets
              .filter((b) => b.category === category)
              .reduce((sum, b) => sum + Number(b.limit), 0);
            const actual = monthExpenses
              .filter((e) => e.category === category)
              .reduce((sum, e) => sum + Number(e.amount), 0);
            const variance = budgeted - actual;
            const percentUsed = budgeted > 0 ? (actual / budgeted) * 100 : actual > 0 ? 100 : 0;
            return { category, budgeted, actual, variance, percentUsed };
          })
          .sort((a, b) => b.actual - a.actual || b.budgeted - a.budgeted);
      })
    );
  }

  getMonthlyCashflowSeries$(monthsCount = 6): Observable<MonthlyCashflow[]> {
    return combineLatest([this.incomeService.items$, this.expenseService.items$]).pipe(
      map(([incomes, expenses]) => {
        const keys = this.getRecentMonthKeys(monthsCount);
        return keys.map((month) => {
          const income = incomes
            .filter((i) => i.date.startsWith(month))
            .reduce((sum, i) => sum + Number(i.amount), 0);
          const expense = expenses
            .filter((e) => e.date.startsWith(month))
            .reduce((sum, e) => sum + Number(e.amount), 0);

          return {
            month,
            label: this.formatMonthLabel(month),
            income,
            expenses: expense,
            net: income - expense
          };
        });
      })
    );
  }

  exportMonthCsv(month: string, variances: CategoryVariance[], summary: MonthlySummary): void {
    const rows: string[] = [
      `LedgerFlow Financial Report,${month}`,
      '',
      'Summary Metric,Amount',
      `Total Income,${summary.totalIncome.toFixed(2)}`,
      `Total Expenses,${summary.totalExpenses.toFixed(2)}`,
      `Net Cashflow,${summary.netSavings.toFixed(2)}`,
      `Savings Rate (%),${summary.savingsRate.toFixed(1)}`,
      `Total Budgeted,${summary.totalBudgeted.toFixed(2)}`,
      '',
      'Category,Budgeted,Actual,Variance,Utilization (%)',
      ...variances.map(
        (v) =>
          `${v.category},${v.budgeted.toFixed(2)},${v.actual.toFixed(2)},${v.variance.toFixed(2)},${v.percentUsed.toFixed(1)}`
      )
    ];

    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ledgerflow-report-${month}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  private getRecentMonthKeys(count: number): string[] {
    const result: string[] = [];
    const cursor = new Date();
    cursor.setDate(1);
    cursor.setMonth(cursor.getMonth() - (count - 1));

    for (let i = 0; i < count; i++) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, '0');
      result.push(`${y}-${m}`);
      cursor.setMonth(cursor.getMonth() + 1);
    }
    return result;
  }

  private formatMonthLabel(monthKey: string): string {
    const [year, month] = monthKey.split('-').map(Number);
    const d = new Date(year, (month || 1) - 1, 1);
    return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  }
}
