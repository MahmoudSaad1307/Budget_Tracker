import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../../core/services/auth.service';
import { ScrollAnimationDirective } from '../../../shared/directives/scroll-animation.directive';

function passwordsMatchValidator(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirmPassword = group.get('confirmPassword')?.value;
  return password && confirmPassword && password !== confirmPassword
    ? { passwordMismatch: true }
    : null;
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, ScrollAnimationDirective, MatButtonModule, MatIconModule],
  template: `
    <div class="auth-page">
      <div class="auth-card" appScrollAnimation="zoom-in">
        <div class="auth-brand" appScrollAnimation="fade-down" [scrollDelay]="80">
          <div class="brand-badge">LF</div>
          <div>
            <h1>Create your account</h1>
            <p>Start tracking budgets, income, expenses, and savings goals.</p>
          </div>
        </div>

        @if (errorMessage()) {
          <div class="alert-error">{{ errorMessage() }}</div>
        }

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="auth-form">
          <div class="form-field">
            <label for="name">Full Name</label>
            <input id="name" type="text" formControlName="name" placeholder="Jane Doe" />
            @if (form.controls.name.touched && form.controls.name.invalid) {
              <span class="field-error">Full name is required (min 2 characters).</span>
            }
          </div>

          <div class="form-field">
            <label for="email">Email Address</label>
            <input id="email" type="email" formControlName="email" placeholder="jane@example.com" />
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <span class="field-error">Enter a valid email address.</span>
            }
          </div>

          <div class="form-field">
            <label for="password">Password</label>
            <input id="password" type="password" formControlName="password" placeholder="At least 6 characters" />
            @if (form.controls.password.touched && form.controls.password.invalid) {
              <span class="field-error">Password must be at least 6 characters.</span>
            }
          </div>

          <div class="form-field">
            <label for="confirmPassword">Confirm Password</label>
            <input id="confirmPassword" type="password" formControlName="confirmPassword" placeholder="Repeat password" />
            @if (form.controls.confirmPassword.touched && form.hasError('passwordMismatch')) {
              <span class="field-error">Passwords do not match.</span>
            }
          </div>

          <button mat-flat-button color="primary" type="submit" class="submit-btn" [disabled]="submitting()">
            <mat-icon aria-hidden="true">person_add</mat-icon>
            {{ submitting() ? 'Creating account...' : 'Create Account' }}
          </button>
        </form>

        <p class="auth-switch">
          Already have an account?
          <a routerLink="/login">Sign in</a>
        </p>
      </div>
    </div>
  `,
  styles: [
    `
      .auth-page {
        min-height: 100vh;
        display: grid;
        place-items: center;
        padding: 1.5rem;
        background: radial-gradient(circle at top left, #e7f0eb 0%, var(--bg) 55%);
      }
      .auth-card {
        width: 100%;
        max-width: 440px;
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: var(--radius-lg);
        padding: 2rem;
        box-shadow: var(--shadow-lg);
      }
      .auth-brand {
        display: flex;
        align-items: center;
        gap: 0.9rem;
        margin-bottom: 1.5rem;
      }
      .brand-badge {
        width: 44px;
        height: 44px;
        border-radius: 12px;
        background: var(--forest);
        color: #ffffff;
        font-weight: 800;
        display: grid;
        place-items: center;
        flex-shrink: 0;
      }
      .auth-brand h1 {
        margin: 0;
        font-size: 1.35rem;
      }
      .auth-brand p {
        margin: 0.15rem 0 0;
        font-size: 0.86rem;
        color: var(--text-secondary);
      }
      .auth-form {
        display: flex;
        flex-direction: column;
        gap: 0.95rem;
      }
      .submit-btn {
        width: 100%;
        padding: 0.72rem;
        margin-top: 0.25rem;
      }
      .auth-switch {
        margin: 1.25rem 0 0;
        text-align: center;
        font-size: 0.88rem;
        color: var(--text-secondary);
      }
      .auth-switch a {
        color: var(--forest);
        font-weight: 700;
      }
    `
  ]
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly submitting = signal(false);
  readonly errorMessage = signal('');

  readonly form = this.fb.nonNullable.group(
    {
      name: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]]
    },
    { validators: passwordsMatchValidator }
  );

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { name, email, password } = this.form.getRawValue();
    this.submitting.set(true);
    this.errorMessage.set('');

    this.authService.register({ name, email, password }).subscribe({
      next: () => {
        this.submitting.set(false);
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.submitting.set(false);
        this.errorMessage.set(err?.error?.message || 'Registration failed.');
      }
    });
  }
}
