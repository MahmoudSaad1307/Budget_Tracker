import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ScrollAnimationDirective } from '../../../shared/directives/scroll-animation.directive';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, ScrollAnimationDirective, MatButtonModule, MatIconModule],
  template: `
    <div class="auth-page">
      <div class="auth-card" appScrollAnimation="zoom-in">
        <div class="auth-brand" appScrollAnimation="fade-down" [scrollDelay]="80">
          <div class="brand-badge">LF</div>
          <div>
            <h1>Welcome back</h1>
            <p>Sign in to manage your budgets, cashflow, and goals.</p>
          </div>
        </div>

        @if (errorMessage()) {
          <div class="alert-error">{{ errorMessage() }}</div>
        }

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="auth-form">
          <div class="form-field">
            <label for="email">Email Address</label>
            <input id="email" type="email" formControlName="email" placeholder="you@example.com" />
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <span class="field-error">Enter a valid email address.</span>
            }
          </div>

          <div class="form-field">
            <label for="password">Password</label>
            <input id="password" type="password" formControlName="password" placeholder="••••••" />
            @if (form.controls.password.touched && form.controls.password.invalid) {
              <span class="field-error">Password is required.</span>
            }
          </div>

          <button mat-flat-button color="primary" type="submit" class="submit-btn" [disabled]="submitting()">
            <mat-icon aria-hidden="true">login</mat-icon>
            {{ submitting() ? 'Signing in...' : 'Sign In' }}
          </button>
        </form>

        <div class="demo-box" appScrollAnimation="fade-up" [scrollDelay]="180">
          <div>
            <strong>Demo Account</strong>
            <span>Pre-loaded with 4 months of sample budgets & goals</span>
          </div>
          <button mat-stroked-button type="button" (click)="fillAndLoginDemo()" [disabled]="submitting()">
            Try Demo
          </button>
        </div>

        <p class="auth-switch">
          New to LedgerFlow?
          <a routerLink="/register">Create an account</a>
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
        gap: 1rem;
      }
      .submit-btn {
        width: 100%;
        padding: 0.72rem;
        margin-top: 0.25rem;
      }
      .demo-box {
        margin-top: 1.25rem;
        padding: 0.85rem 1rem;
        background: var(--bg);
        border: 1px dashed var(--border-strong);
        border-radius: var(--radius-md);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
      }
      .demo-box strong {
        display: block;
        font-size: 0.84rem;
      }
      .demo-box span {
        display: block;
        font-size: 0.76rem;
        color: var(--text-muted);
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
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly submitting = signal(false);
  readonly errorMessage = signal('');

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]], 
    password: ['', [Validators.required]]
  });

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitCredentials(this.form.getRawValue());
  }

  fillAndLoginDemo(): void {
    this.form.setValue({ email: 'demo@ledgerflow.app', password: 'demo1234' });
    this.submitting.set(true);
    this.errorMessage.set('');
    this.authService.loginDemo('demo@ledgerflow.app', 'demo1234').subscribe({
      next: () => {
        this.submitting.set(false);
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.submitting.set(false);
        this.errorMessage.set(err?.error?.message || 'Unable to sign in to demo account.');
      }
    });
  }

  private submitCredentials(creds: { email: string; password: string }): void {
    this.submitting.set(true);
    this.errorMessage.set('');
    this.authService.login(creds).subscribe({
      next: () => {
        this.submitting.set(false);
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.submitting.set(false);
        this.errorMessage.set(err?.error?.message || 'Unable to sign in. Please check your credentials.');
      }
    });
  }
}
