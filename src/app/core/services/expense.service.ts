import { Injectable } from '@angular/core';
import { Expense } from '../models/finance.model';
import { BaseFirebaseCollectionService } from './base-collection.service';

@Injectable({
  providedIn: 'root'
})
export class ExpenseService extends BaseFirebaseCollectionService<Expense> {
  constructor() {
    super('expenses');
  }

  protected override sortItems(items: Expense[]): Expense[] {
    return [...items].sort((a, b) => b.date.localeCompare(a.date));
  }
}
