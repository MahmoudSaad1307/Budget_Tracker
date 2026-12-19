import { AsyncPipe, CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormsModule,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { map } from 'rxjs';
import { Goal, GoalType } from '../../../core/models/finance.model';
import { GoalService } from '../../../core/services/goal.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { ProgressBarComponent } from '../../../shared/components/progress-bar/progress-bar.component';
import { SummaryCardComponent } from '../../../shared/components/summary-card/summary-card.component';
import { ScrollAnimationDirective } from '../../../shared/directives/scroll-animation.directive';

function currentNotGreaterThanTarget(group: AbstractControl): ValidationErrors | null {
  const target = Number(group.get('targetAmount')?.value ?? 0);
  const current = Number(group.get('currentAmount')?.value ?? 0);
  return target > 0 && current > target ? { exceedsTarget: true } : null;
}

@Component({
  selector: 'app-goal-list',
  standalone: true,
  imports: [
    AsyncPipe,
    CurrencyPipe,
    DatePipe,
    DecimalPipe,
    FormsModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    SummaryCardComponent,
    ProgressBarComponent,
    ConfirmModalComponent,
    ScrollAnimationDirective
  ],
  template: `
    <div class="page-header" appScrollAnimation="fade-down">
      <div>
        <h1>Financial Goals</h1>
        <p class="page-subtitle">Save for milestones or pay down debt with live progress tracking.</p>
      </div>
    </div>

    @if (vm$ | async; as vm) {
      <div class="kpi-grid">
        <app-summary-card
          appScrollAnimation="fade-up"
          [scrollDelay]="0"
          label="Total Saved / Paid"
          [value]="(vm.totalSaved | currency) ?? '$0.00'"
          tone="positive"
        >
          <span>{{ vm.overallPercent | number: '1.0-0' }}% of total goal targets</span>
        </app-summary-card>

        <app-summary-card
          appScrollAnimation="fade-up"
          [scrollDelay]="80"
          label="Total Target"
          [value]="(vm.totalTarget | currency) ?? '$0.00'"
          tone="neutral"
        >
          <span>{{ vm.completedCount }} of {{ vm.goals.length }} goal(s) completed</span>
        </app-summary-card>
      </div>

      <div class="goals-layout">
        <section class="card" appScrollAnimation="fade-right" [scrollDelay]="100">
          <h2 class="card-title">{{ editingId() ? 'Edit Goal' : 'Create Financial Goal' }}</h2>

          @if (errorMessage()) {
            <div class="alert-error">{{ errorMessage() }}</div>
          }

          <form [formGroup]="form" (ngSubmit)="saveGoal()" class="goal-form">
            <div class="form-field">
              <label for="title">Goal Title</label>
              <input id="title" type="text" formControlName="title" placeholder="e.g. Vacation Fund" />
              @if (form.controls.title.touched && form.controls.title.invalid) {
                <span class="field-error">Goal title is required.</span>
              }
            </div>

            <div class="form-field">
              <label for="type">Goal Type</label>
              <select id="type" formControlName="type">
                <option value="savings">Savings Goal</option>
                <option value="debt">Debt Payoff</option>
              </select>
            </div>

            <div class="form-field">
              <label for="targetAmount">Target Amount ($)</label>
              <input id="targetAmount" type="number" min="1" step="50" formControlName="targetAmount" />
              @if (form.controls.targetAmount.touched && form.controls.targetAmount.invalid) {
                <span class="field-error">Target must be at least $1.</span>
              }
            </div>

            <div class="form-field">
              <label for="currentAmount">Current Progress ($)</label>
              <input id="currentAmount" type="number" min="0" step="25" formControlName="currentAmount" />
              @if (form.hasError('exceedsTarget')) {
                <span class="field-error">Current amount cannot exceed target amount.</span>
              }
            </div>

            <div class="form-field">
              <label for="deadline">Target Date</label>
              <input id="deadline" type="date" formControlName="deadline" />
              @if (form.controls.deadline.touched && form.controls.deadline.invalid) {
                <span class="field-error">Target date is required.</span>
              }
            </div>

            <div class="form-actions">
              @if (editingId()) {
                <button mat-button type="button" (click)="cancelEdit()">Cancel</button>
              }
              <button mat-flat-button color="primary" type="submit" [disabled]="saving()">
                <mat-icon aria-hidden="true">flag</mat-icon>
                {{ saving() ? 'Saving...' : editingId() ? 'Update Goal' : 'Create Goal' }}
              </button>
            </div>
          </form>
        </section>

        <section class="goals-grid">
          @for (goal of vm.goals; track goal.id; let idx = $index) {
            <article class="card goal-card" appScrollAnimation="zoom-in" [scrollDelay]="120 + idx * 75">
              <div class="goal-top">
                <div>
                  <span class="badge" [class.badge-forest]="goal.type === 'savings'" [class.badge-warning]="goal.type === 'debt'">
                    {{ goal.type === 'savings' ? 'Savings' : 'Debt Payoff' }}
                  </span>
                  <h3>{{ goal.title }}</h3>
                  <div class="goal-deadline">Target date: {{ goal.deadline | date: 'mediumDate' }}</div>
                </div>
                <div class="goal-actions">
                  <button
                    mat-icon-button
                    type="button"
                    matTooltip="Edit goal"
                    aria-label="Edit goal"
                    (click)="startEdit(goal)"
                  >
                    <mat-icon>edit</mat-icon>
                  </button>
                  <button
                    mat-icon-button
                    color="warn"
                    type="button"
                    matTooltip="Delete goal"
                    aria-label="Delete goal"
                    (click)="confirmDeleteId.set(goal.id || null)"
                  >
                    <mat-icon>delete_outline</mat-icon>
                  </button>
                </div>
              </div>

              <div class="goal-metrics tabular-nums">
                <strong>{{ goal.currentAmount | currency }}</strong>
                <span>of {{ goal.targetAmount | currency }} ({{ goalPercent(goal) | number: '1.0-0' }}%)</span>
              </div>

              <app-progress-bar [percent]="goalPercent(goal)" mode="goal"></app-progress-bar>

              @if (goal.currentAmount < goal.targetAmount) {
                <div class="contribute-row">
                  <button mat-stroked-button type="button" (click)="quickContribute(goal, 100)">
                    +$100
                  </button>
                  <button mat-stroked-button type="button" (click)="quickContribute(goal, 250)">
                    +$250
                  </button>
                  <div class="custom-contrib">
                    <input
                      type="number"
                      min="1"
                      class="control-input"
                      placeholder="Custom $"
                      [ngModel]="customContribution[goal.id || ''] ?? null"
                      (ngModelChange)="customContribution[goal.id || ''] = $event"
                    />
                    <button
                      mat-flat-button
                      color="primary"
                      type="button"
                      (click)="applyCustomContribution(goal)"
                    >
                      Add
                    </button>
                  </div>
                </div>
              } @else {
                <div class="goal-complete badge badge-positive">Goal Reached!</div>
              }
            </article>
          } @empty {
            <div class="card empty-state">
              <strong>No goals yet</strong>
              <p>Create a savings or debt payoff goal to start tracking milestones.</p>
            </div>
          }
        </section>
      </div>
    }

    <app-confirm-modal
      [open]="confirmDeleteId() !== null"
      title="Delete Financial Goal"
      message="Are you sure you want to remove this goal?"
      (cancelled)="confirmDeleteId.set(null)"
      (confirmed)="deleteConfirmed()"
    ></app-confirm-modal>
  `,
  styles: [
    `
      .goals-layout {
        display: grid;
        grid-template-columns: 330px 1fr;
        gap: 1.25rem;
        align-items: start;
      }
      @media (max-width: 960px) {
        .goals-layout {
          grid-template-columns: 1fr;
        }
      }
      .goal-form {
        display: flex;
        flex-direction: column;
        gap: 0.9rem;
      }
      .form-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.5rem;
      }
      .goals-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
        gap: 1rem;
      }
      .goal-card {
        display: flex;
        flex-direction: column;
        gap: 0.85rem;
      }
      .goal-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 0.5rem;
      }
      .goal-top h3 {
        margin: 0.45rem 0 0.15rem;
        font-size: 1.05rem;
      }
      .goal-deadline {
        font-size: 0.8rem;
        color: var(--text-muted);
      }
      .goal-actions {
        display: flex;
        gap: 0.25rem;
      }
      .goal-metrics {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        font-size: 0.9rem;
      }
      .goal-metrics span {
        color: var(--text-secondary);
        font-size: 0.82rem;
      }
      .contribute-row {
        display: flex;
        align-items: center;
        gap: 0.45rem;
        flex-wrap: wrap;
        padding-top: 0.25rem;
      }
      .custom-contrib {
        display: flex;
        gap: 0.35rem;
        margin-left: auto;
      }
      .custom-contrib input {
        width: 92px;
        padding: 0.32rem 0.5rem;
        font-size: 0.82rem;
      }
      .goal-complete {
        align-self: flex-start;
      }
    `
  ]
})
export class GoalListComponent {
  private readonly fb = inject(FormBuilder);
  private readonly goalService = inject(GoalService);
  private readonly notification = inject(NotificationService);

  readonly editingId = signal<string | null>(null);
  readonly saving = signal(false);
  readonly errorMessage = signal('');
  readonly confirmDeleteId = signal<string | null>(null);
  readonly customContribution: Record<string, number | null> = {};

  readonly form = this.fb.nonNullable.group(
    {
      title: ['', [Validators.required, Validators.minLength(2)]],
      type: ['savings' as GoalType, Validators.required],
      targetAmount: [2000, [Validators.required, Validators.min(1)]],
      currentAmount: [0, [Validators.required, Validators.min(0)]],
      deadline: [this.defaultDeadline(), Validators.required]
    },
    { validators: currentNotGreaterThanTarget }
  );

  readonly vm$ = this.goalService.items$.pipe(
    map((goals) => {
      const totalSaved = goals.reduce((sum, g) => sum + Number(g.currentAmount), 0);
      const totalTarget = goals.reduce((sum, g) => sum + Number(g.targetAmount), 0);
      const overallPercent = totalTarget > 0 ? (totalSaved / totalTarget) * 100 : 0;
      const completedCount = goals.filter((g) => g.currentAmount >= g.targetAmount).length;
      return { goals, totalSaved, totalTarget, overallPercent, completedCount };
    })
  );

  goalPercent(goal: Goal): number {
    return goal.targetAmount > 0 ? (goal.currentAmount / goal.targetAmount) * 100 : 0;
  }

  startEdit(goal: Goal): void {
    this.editingId.set(goal.id ?? null);
    this.form.patchValue({
      title: goal.title,
      type: goal.type,
      targetAmount: goal.targetAmount,
      currentAmount: goal.currentAmount,
      deadline: goal.deadline
    });
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.form.reset({
      title: '',
      type: 'savings',
      targetAmount: 2000,
      currentAmount: 0,
      deadline: this.defaultDeadline()
    });
  }

  saveGoal(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const payload = {
      title: raw.title.trim(),
      type: raw.type,
      targetAmount: Number(raw.targetAmount),
      currentAmount: Number(raw.currentAmount),
      deadline: raw.deadline
    };

    this.saving.set(true);
    this.errorMessage.set('');
    const id = this.editingId();
    const req$ = id ? this.goalService.update(id, payload) : this.goalService.create(payload);

    req$.subscribe({
      next: () => {
        this.saving.set(false);
        this.notification.success(id ? 'Goal updated.' : 'Goal created.');
        this.cancelEdit();
      },
      error: (err) => {
        this.saving.set(false);
        this.errorMessage.set(err?.error?.error || err?.message || 'Failed to save goal.');
      }
    });
  }

  quickContribute(goal: Goal, amount: number): void {
    this.goalService.contribute(goal, amount).subscribe(() => {
      this.notification.success(`Added $${amount} toward ${goal.title}.`);
    });
  }

  applyCustomContribution(goal: Goal): void {
    const key = goal.id || '';
    const val = Number(this.customContribution[key] ?? 0);
    if (val > 0) {
      this.goalService.contribute(goal, val).subscribe(() => {
        this.customContribution[key] = null;
        this.notification.success(`Added $${val} toward ${goal.title}.`);
      });
    }
  }

  deleteConfirmed(): void {
    const id = this.confirmDeleteId();
    if (!id) return;
    this.goalService.delete(id).subscribe(() => {
      this.confirmDeleteId.set(null);
      this.notification.success('Goal deleted.');
    });
  }

  private defaultDeadline(): string {
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    return d.toISOString().slice(0, 10);
  }
}
