import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Budget, ExpenseCategory } from '../models/finance.model';
import { BaseFirebaseCollectionService } from './base-collection.service';

@Injectable({
  providedIn: 'root'
})
export class BudgetService extends BaseFirebaseCollectionService<Budget> {
  constructor() {
    super('budgets');
  }

  upsertBudget(month: string, category: ExpenseCategory, limit: number): Observable<Budget> {
    const existing = this.itemsSubject.value.find(
      (b) => b.month === month && b.category === category
    );
    if (existing?.id) {
      return this.update(existing.id, { limit });
    }
    return this.create({ month, category, limit });
  }

  protected override sortItems(items: Budget[]): Budget[] {
    return [...items].sort((a, b) => a.category.localeCompare(b.category));
  }
}
