export type ExpenseCategory =
  | 'Housing'
  | 'Food'
  | 'Transport'
  | 'Utilities'
  | 'Entertainment'
  | 'Healthcare'
  | 'Shopping'
  | 'Other';

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Housing',
  'Food',
  'Transport',
  'Utilities',
  'Entertainment',
  'Healthcare',
  'Shopping',
  'Other'
];

export const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  Housing: '#1B4332',
  Food: '#D97706',
  Transport: '#2563EB',
  Utilities: '#0D9488',
  Entertainment: '#7C3AED',
  Healthcare: '#DC2626',
  Shopping: '#DB2777',
  Other: '#64748B'
};

export type RecurringFrequency = 'weekly' | 'monthly' | 'yearly';

export interface Expense {
  id?: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  date: string; // YYYY-MM-DD
  isRecurring: boolean;
  frequency?: RecurringFrequency;
  notes?: string;
}

export interface Income {
  id?: string;
  source: string;
  amount: number;
  date: string; // YYYY-MM-DD
  isRecurring: boolean;
  notes?: string;
}

export interface Budget {
  id?: string;
  month: string; // YYYY-MM
  category: ExpenseCategory;
  limit: number;
}

export type GoalType = 'savings' | 'debt';

export interface Goal {
  id?: string;
  title: string;
  type: GoalType;
  targetAmount: number;
  currentAmount: number;
  deadline: string; // YYYY-MM-DD
}

export interface CategoryVariance {
  category: ExpenseCategory;
  budgeted: number;
  actual: number;
  variance: number; // budgeted - actual (positive = under budget)
  percentUsed: number;
}

export interface MonthlyCashflow {
  month: string; // YYYY-MM
  label: string; // e.g. 'Dec 2026'
  income: number;
  expenses: number;
  net: number;
}

export interface MonthlySummary {
  month: string;
  totalIncome: number;
  totalExpenses: number;
  netSavings: number;
  savingsRate: number;
  totalBudgeted: number;
  budgetRemaining: number;
  totalGoalSaved: number;
  totalGoalTarget: number;
}
