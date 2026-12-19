import { AsyncPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ScrollAnimationDirective } from '../../directives/scroll-animation.directive';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    AsyncPipe,
    ScrollAnimationDirective,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule
  ],
  template: `
    <div class="shell">
      <header class="mobile-topbar no-print">
        <button
          mat-icon-button
          type="button"
          class="menu-toggle"
          (click)="mobileNavOpen.set(!mobileNavOpen())"
          aria-label="Toggle navigation"
        >
          <mat-icon>menu</mat-icon>
        </button>
        <span class="brand-name">LedgerFlow</span>
      </header>

      <aside class="sidebar no-print" [class.open]="mobileNavOpen()">
        <div class="sidebar-brand" appScrollAnimation="fade-down">
          <div class="brand-mark">LF</div>
          <div>
            <div class="brand-name">LedgerFlow</div>
            <div class="brand-tag">Personal Finance</div>
          </div>
        </div>

        <nav class="nav-links" (click)="mobileNavOpen.set(false)">
          <a routerLink="/dashboard" routerLinkActive="active">
            <mat-icon aria-hidden="true">dashboard</mat-icon>
            <span>Dashboard</span>
          </a>
          <a routerLink="/budgets" routerLinkActive="active">
            <mat-icon aria-hidden="true">pie_chart</mat-icon>
            <span>Budgets</span>
          </a>
          <a routerLink="/expenses" routerLinkActive="active">
            <mat-icon aria-hidden="true">receipt_long</mat-icon>
            <span>Expenses</span>
          </a>
          <a routerLink="/income" routerLinkActive="active">
            <mat-icon aria-hidden="true">payments</mat-icon>
            <span>Income</span>
          </a>
          <a routerLink="/goals" routerLinkActive="active">
            <mat-icon aria-hidden="true">flag</mat-icon>
            <span>Goals</span>
          </a>
          <a routerLink="/reports" routerLinkActive="active">
            <mat-icon aria-hidden="true">bar_chart</mat-icon>
            <span>Reports</span>
          </a>
        </nav>

        @if (session$ | async; as session) {
          <div class="sidebar-footer">
            <div class="user-chip">
              <div class="avatar">{{ session.user.name.charAt(0).toUpperCase() }}</div>
              <div class="user-meta">
                <div class="user-name">{{ session.user.name }}</div>
                <div class="user-email">{{ session.user.email }}</div>
              </div>
            </div>
            <button
              mat-stroked-button
              type="button"
              class="logout-btn"
              matTooltip="Sign out of LedgerFlow"
              (click)="logout()"
            >
              <mat-icon aria-hidden="true">logout</mat-icon>
              <span>Sign out</span>
            </button>
          </div>
        }
      </aside>

      @if (mobileNavOpen()) {
        <div class="sidebar-backdrop no-print" (click)="mobileNavOpen.set(false)"></div>
      }

      <main class="shell-main">
        <div class="content-container">
          <router-outlet></router-outlet>
        </div>
      </main>
    </div>
  `,
  styles: [
    `
      .shell { min-height: 100vh; display: flex; flex-direction: column; }
      .mobile-topbar { display: none; align-items: center; gap: .75rem; padding: .85rem 1rem; background: var(--forest); color: #fff; position: sticky; top: 0; z-index: 40; }
      .menu-toggle { color: #fff !important; }
      .sidebar { position: fixed; inset: 0 auto 0 0; width: 248px; background: linear-gradient(180deg, #163024 0%, #10241b 100%); color: #ecf3ef; padding: 1.5rem 1rem; display: flex; flex-direction: column; z-index: 50; transition: transform .22s ease; }
      .sidebar-brand { display: flex; align-items: center; gap: .75rem; padding: 0 .5rem 1.4rem; border-bottom: 1px solid rgba(255,255,255,.1); }
      .brand-mark { width: 38px; height: 38px; border-radius: 10px; background: #27a768; color: #0b2419; font-weight: 800; display: grid; place-items: center; box-shadow: 0 6px 16px rgba(39,167,104,.35); }
      .brand-name { font-weight: 700; font-size: 1.05rem; }
      .brand-tag { font-size: .74rem; color: #9cb8aa; }
      .nav-links { display: flex; flex-direction: column; gap: .3rem; margin-top: 1.25rem; flex: 1; }
      .nav-links a { display: flex; align-items: center; gap: .68rem; text-decoration: none; padding: .64rem .88rem; border-radius: var(--radius-sm); font-size: .92rem; font-weight: 500; color: #c5d6cd; transition: background-color .15s, color .15s, transform .15s; }
      .nav-links a mat-icon { width: 20px; height: 20px; font-size: 20px; opacity: .85; flex-shrink: 0; }
      .sidebar-footer { border-top: 1px solid rgba(255,255,255,.12); padding-top: 1rem; display: flex; flex-direction: column; gap: .75rem; }
      .user-chip { display: flex; align-items: center; gap: .65rem; }
      .avatar { width: 34px; height: 34px; border-radius: 50%; background: rgba(255,255,255,.18); display: grid; place-items: center; font-weight: 700; flex-shrink: 0; }
      .user-meta { min-width: 0; }
      .user-name, .user-email { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .user-name { font-size: .86rem; font-weight: 600; }
      .user-email { font-size: .74rem; color: #9cb8aa; }
      .logout-btn { width: 100%; color: #e6f0ea !important; border-color: rgba(255,255,255,.28) !important; }
      .logout-btn:hover { background: rgba(255,255,255,.1); }
      .shell-main { margin-left: 248px; padding: 2rem; flex: 1; }
      .content-container { max-width: 1180px; margin: 0 auto; }
    `
  ]
})
export class AppLayoutComponent {
  private readonly authService = inject(AuthService);
  readonly session$ = this.authService.session$;
  readonly mobileNavOpen = signal(false);

  logout(): void {
    this.authService.logout();
  }
}
