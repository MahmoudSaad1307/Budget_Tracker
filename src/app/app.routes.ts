import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';
import { AppLayoutComponent } from './shared/components/app-layout/app-layout.component';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/login/login.component').then((m) => m.LoginComponent)
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/register/register.component').then((m) => m.RegisterComponent)
  },
  {
    path: '',
    component: AppLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent)
      },
      {
        path: 'budgets',
        loadComponent: () =>
          import('./features/budgets/budget-list/budget-list.component').then(
            (m) => m.BudgetListComponent
          )
      },
      {
        path: 'expenses',
        loadComponent: () =>
          import('./features/expenses/expense-list/expense-list.component').then(
            (m) => m.ExpenseListComponent
          )
      },
      {
        path: 'expenses/new',
        loadComponent: () =>
          import('./features/expenses/expense-form/expense-form.component').then(
            (m) => m.ExpenseFormComponent
          )
      },
      {
        path: 'expenses/:id/edit',
        loadComponent: () =>
          import('./features/expenses/expense-form/expense-form.component').then(
            (m) => m.ExpenseFormComponent
          )
      },
      {
        path: 'income',
        loadComponent: () =>
          import('./features/income/income-list/income-list.component').then(
            (m) => m.IncomeListComponent
          )
      },
      {
        path: 'goals',
        loadComponent: () =>
          import('./features/goals/goal-list/goal-list.component').then((m) => m.GoalListComponent)
      },
      {
        path: 'reports',
        loadComponent: () =>
          import('./features/reports/reports.component').then((m) => m.ReportsComponent)
      }
    ]
  },
  { path: '**', redirectTo: 'dashboard' }
];
