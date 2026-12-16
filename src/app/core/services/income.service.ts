import { Injectable } from '@angular/core';
import { Income } from '../models/finance.model';
import { BaseFirebaseCollectionService } from './base-collection.service';

@Injectable({
  providedIn: 'root'
})
export class IncomeService extends BaseFirebaseCollectionService<Income> {
  constructor() {
    super('incomes');
  }

  protected override sortItems(items: Income[]): Income[] {
    return [...items].sort((a, b) => b.date.localeCompare(a.date));
  }
}
