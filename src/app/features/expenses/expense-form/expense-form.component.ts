import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription, filter, take } from 'rxjs';
import {
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  RecurringFrequency
} from '../../../core/models/finance.model';
import { ExpenseService } from '../../../core/services/expense.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ScrollAnimationDirective } from '../../../shared/directives/scroll-animation.directive';

@Component({
  selector: 'app-expense-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, ScrollAnimationDirective, MatButtonModule, MatIconModule],
  template: `
    <div class="page-header" appScrollAnimation="fade-down">
      <div>
        <h1>{{ editingId() ? 'Edit Expense' : 'Add Expense' }}</h1>
        <p class="page-subtitle">Record a new expense or update recurring schedule details.</p>
      </div>
      <div class="header-actions">
        <a mat-stroked-button routerLink="/expenses">
          <mat-icon aria-hidden="true">arrow_back</mat-icon>
          Back to Expenses
        </a>
      </div>
    </div>

    <section class="card form-card" appScrollAnimation="zoom-in" [scrollDelay]="80">
      @if (errorMessage()) {
        <div class="alert-error">{{ errorMessage() }}</div>
      }
      <form [formGroup]="form" (ngSubmit)="onSubmit()" class="form-grid">
        <div class="form-field">
          <label for="title">Expense Title</label>
          <input id="title" type="text" formControlName="title" placeholder="e.g. Monthly Groceries" />
          @if (form.controls.title.touched && form.controls.title.invalid) {
            <span class="field-error">Title is required.</span>
          }
        </div>

        <div class="form-field">
          <label for="amount">Amount ($)</label>
          <input id="amount" type="number" step="0.01" min="0.01" formControlName="amount" placeholder="0.00" />
          @if (form.controls.amount.touched && form.controls.amount.invalid) {
            <span class="field-error">Amount must be greater than 0.</span>
          }
        </div>

        <div class="form-field">
          <label for="category">Category</label>
          <select id="category" formControlName="category">
            @for (cat of categories; track cat) {
              <option [value]="cat">{{ cat }}</option>
            }
          </select>
        </div>

        <div class="form-field">
          <label for="date">Date</label>
          <input id="date" type="date" formControlName="date" />
          @if (form.controls.date.touched && form.controls.date.invalid) {
            <span class="field-error">Date is required.</span>
          }
        </div>

        <div class="form-field full">
          <label class="checkbox-row">
            <input type="checkbox" formControlName="isRecurring" />
            <span>Mark as a recurring expense</span>
          </label>
        </div>

        @if (form.controls.isRecurring.value) {
          <div class="form-field">
            <label for="frequency">Billing Frequency</label>
            <select id="frequency" formControlName="frequency">
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>
        }

        <div class="form-field full">
          <label for="notes">Notes (Optional)</label>
          <textarea id="notes" rows="2" formControlName="notes" placeholder="Optional merchant or memo"></textarea>
        </div>

        <div class="form-actions full">
          <a mat-button routerLink="/expenses">Cancel</a>
          <button mat-flat-button color="primary" type="submit" [disabled]="saving()">
            <mat-icon aria-hidden="true">save</mat-icon>
            {{ saving() ? 'Saving...' : editingId() ? 'Update Expense' : 'Create Expense' }}
          </button>
        </div>
      </form>
    </section>
  `,
  styles: [
    `
      .form-card {
        max-width: 720px;
      }
      .form-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.65rem;
        margin-top: 0.5rem;
      }
    `
  ]
})
export class ExpenseFormComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly expenseService = inject(ExpenseService);
  private readonly notification = inject(NotificationService);

  readonly categories = EXPENSE_CATEGORIES;
  readonly editingId = signal<string | null>(null);
  readonly saving = signal(false);
  readonly errorMessage = signal('');

  private sub = new Subscription();

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(2)]],
    amount: [0, [Validators.required, Validators.min(0.01)]],
    category: ['Food' as ExpenseCategory, Validators.required],
    date: [new Date().toISOString().slice(0, 10), Validators.required],
    isRecurring: [false],
    frequency: ['monthly' as RecurringFrequency],
    notes: ['']
  });

  ngOnInit(): void {
    this.sub.add(
      this.form.controls.isRecurring.valueChanges.subscribe((isRec) => {
        const freqCtrl = this.form.controls.frequency;
        if (isRec) {
          freqCtrl.setValidators([Validators.required]);
        } else {
          freqCtrl.clearValidators();
        }
        freqCtrl.updateValueAndValidity();
      })
    );

    this.sub.add(
      this.route.paramMap.subscribe((params) => {
        const id = params.get('id');
        this.editingId.set(id);
        if (id) {
          const existing = this.expenseService.getById(id);
          if (existing) {
            this.patchForm(existing);
          } else {
            this.sub.add(
              this.expenseService.items$
                .pipe(
                  filter((items) => items.length > 0),
                  take(1)
                )
                .subscribe((items) => {
                  const found = items.find((i) => i.id === id);
                  if (found) this.patchForm(found);
                })
            );
          }
        }
      })
    );
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const payload = {
      title: raw.title.trim(),
      amount: Number(raw.amount),
      category: raw.category,
      date: raw.date,
      isRecurring: raw.isRecurring,
      frequency: raw.isRecurring ? raw.frequency : undefined,
      notes: raw.notes.trim() || undefined
    };

    this.saving.set(true);
    this.errorMessage.set('');
    const id = this.editingId();
    const request$ = id
      ? this.expenseService.update(id, payload)
      : this.expenseService.create(payload);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.notification.success(id ? 'Expense updated.' : 'Expense created.');
        this.router.navigate(['/expenses']);
      },
      error: (err) => {
        this.saving.set(false);
        this.errorMessage.set(err?.error?.error || err?.message || 'Could not save expense.');
      }
    });
  }

  private patchForm(existing: {
    title: string;
    amount: number;
    category: ExpenseCategory;
    date: string;
    isRecurring: boolean;
    frequency?: RecurringFrequency;
    notes?: string;
  }): void {
    this.form.patchValue({
      title: existing.title,
      amount: existing.amount,
      category: existing.category,
      date: existing.date,
      isRecurring: existing.isRecurring,
      frequency: existing.frequency || 'monthly',
      notes: existing.notes || ''
    });
  }
}
