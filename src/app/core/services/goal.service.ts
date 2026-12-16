import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Goal } from '../models/finance.model';
import { BaseFirebaseCollectionService } from './base-collection.service';

@Injectable({
  providedIn: 'root'
})
export class GoalService extends BaseFirebaseCollectionService<Goal> {
  constructor() {
    super('goals');
  }

  contribute(goal: Goal, amountToAdd: number): Observable<Goal> {
    if (!goal.id) {
      throw new Error('Goal ID is required to record a contribution.');
    }
    const nextAmount = Math.min(goal.targetAmount, Math.max(0, goal.currentAmount + amountToAdd));
    return this.update(goal.id, { currentAmount: nextAmount });
  }

  protected override sortItems(items: Goal[]): Goal[] {
    return [...items].sort((a, b) => a.deadline.localeCompare(b.deadline));
  }
}
