import { AsyncPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ScrollAnimationDirective } from '../../directives/scroll-animation.directive';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, AsyncPipe, ScrollAnimationDirective],
  template: `
    <div class="shell">
      <header class="mobile-topbar no-print">
        <button
          type="button"
          class="menu-toggle"
          (click)="mobileNavOpen.set(!mobileNavOpen())"
          aria-label="Toggle navigation"
        >
          ☰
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
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z"/></svg>
            <span>Dashboard</span>
          </a>
          <a routerLink="/budgets" routerLinkActive="active">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10H12V2zm2 0v8h8A10 10 0 0 0 14 2z"/></svg>
            <span>Budgets</span>
          </a>
          <a routerLink="/expenses" routerLinkActive="active">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zm10 0c-1.1 0-1.99.9-1.99 2S15.9 22 17 22s2-.9 2-2-.9-2-2-2zM7.16 14.26l.03-.12.9-1.64h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49A1 1 0 0 0 20 3.5H5.21L4.27 1.5H1v2h2l3.6 7.59-1.35 2.44C4.52 14.87 5.48 16.5 7 16.5h12v-2H7.42c-.14 0-.25-.11-.26-.24z"/></svg>
            <span>Expenses</span>
          </a>
          <a routerLink="/income" routerLinkActive="active">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11.8 10.9c-2.27-.59-3-1.2-3-2.15 0-1.09 1.01-1.85 2.7-1.85 1.78 0 2.44.85 2.5 2.1h2.21c-.07-1.72-1.12-3.3-3.21-3.81V3h-3v2.16c-1.94.42-3.5 1.68-3.5 3.61 0 2.31 1.91 3.46 4.7 4.13 2.5.6 3 1.48 3 2.41 0 .69-.49 1.79-2.7 1.79-2.06 0-2.87-.92-2.98-2.1h-2.2c.12 2.19 1.76 3.42 3.68 3.83V21h3v-2.15c1.95-.37 3.5-1.5 3.5-3.55 0-2.84-2.43-3.81-4.7-4.4z"/></svg>
            <span>Income</span>
          </a>
          <a routerLink="/goals" routerLinkActive="active">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10h-2a8 8 0 1 1-8-8V2zm0 4a6 6 0 1 0 6 6h-2a4 4 0 1 1-4-4V6zm0 4a2 2 0 1 0 2 2h-2v-2z"/></svg>
            <span>Goals</span>
          </a>
          <a routerLink="/reports" routerLinkActive="active">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17h3v-7H3v7zm5 0h3V7H8v10zm5 0h3v-4h-3v4zm5 0h3V4h-3v13z"/></svg>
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
            <button type="button" class="btn btn-ghost btn-sm logout-btn" (click)="logout()">
              Sign out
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
      .menu-toggle { background: rgba(255,255,255,.12); border: none; color: #fff; border-radius: 6px; width: 36px; height: 36px; font-size: 1.1rem; cursor: pointer; }
      .sidebar { position: fixed; inset: 0 auto 0 0; width: 248px; background: linear-gradient(180deg, #163024 0%, #10241b 100%); color: #ecf3ef; padding: 1.5rem 1rem; display: flex; flex-direction: column; z-index: 50; transition: transform .22s ease; }
      .sidebar-brand { display: flex; align-items: center; gap: .75rem; padding: 0 .5rem 1.4rem; border-bottom: 1px solid rgba(255,255,255,.1); }
      .brand-mark { width: 38px; height: 38px; border-radius: 10px; background: #27a768; color: #0b2419; font-weight: 800; display: grid; place-items: center; box-shadow: 0 6px 16px rgba(39,167,104,.35); }
      .brand-name { font-weight: 700; font-size: 1.05rem; }
      .brand-tag { font-size: .74rem; color: #9cb8aa; }
      .nav-links { display: flex; flex-direction: column; gap: .3rem; margin-top: 1.25rem; flex: 1; }
      .nav-links a { display: flex; align-items: center; gap: .68rem; text-decoration: none; padding: .64rem .88rem; border-radius: var(--radius-sm); font-size: .92rem; font-weight: 500; color: #c5d6cd; transition: background-color .15s, color .15s, transform .15s; }
      .nav-links a svg { width: 18px; height: 18px; fill: currentColor; opacity: .8; flex-shrink: 0; }
      .sidebar-footer { border-top: 1px solid rgba(255,255,255,.12); padding-top: 1rem; display: flex; flex-direction: column; gap: .75rem; }
      .user-chip { display: flex; align-items: center; gap: .65rem; }
      .avatar { width: 34px; height: 34px; border-radius: 50%; background: rgba(255,255,255,.18); display: grid; place-items: center; font-weight: 700; flex-shrink: 0; }
      .user-meta { min-width: 0; }
      .user-name, .user-email { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .user-name { font-size: .86rem; font-weight: 600; }
      .user-email { font-size: .74rem; color: #9cb8aa; }
      .logout-btn { width: 100%; color: #e6f0ea; border-color: rgba(255,255,255,.22); }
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
