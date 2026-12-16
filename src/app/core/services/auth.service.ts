import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, catchError, map, of, switchMap, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthSession, LoginCredentials, RegisterPayload } from '../models/user.model';

const SESSION_STORAGE_KEY = 'ledgerflow_session_v1';

interface FirebaseAuthRestResponse {
  idToken: string;
  refreshToken?: string;
  expiresIn?: string;
  email: string;
  localId: string;
  displayName?: string;
}

interface FirebaseRefreshResponse {
  id_token: string;
  refresh_token: string;
  expires_in: string;
  user_id: string;
}

function mapFirebaseAuthError(err: HttpErrorResponse): string {
  const code = err?.error?.error?.message || err?.error?.message || '';
  switch (code) {
    case 'EMAIL_EXISTS':
      return 'An account with this email already exists.';
    case 'INVALID_LOGIN_CREDENTIALS':
    case 'EMAIL_NOT_FOUND':
    case 'INVALID_PASSWORD':
      return 'Invalid email or password.';
    case 'WEAK_PASSWORD':
      return 'Password should be at least 6 characters.';
    case 'USER_DISABLED':
      return 'This account has been disabled.';
    case 'TOO_MANY_ATTEMPTS_TRY_LATER':
      return 'Too many attempts. Please try again later.';
    default:
      return err?.error?.message || 'Authentication failed. Please try again.';
  }
}

function formatMonthOffset(offsetMonths: number): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offsetMonths);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function dateInMonth(offsetMonths: number, day: number): string {
  return `${formatMonthOffset(offsetMonths)}-${String(Math.min(day, 28)).padStart(2, '0')}`;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly sessionSubject = new BehaviorSubject<AuthSession | null>(this.restoreSession());
  readonly session$ = this.sessionSubject.asObservable();

  constructor() {
    const restored = this.sessionSubject.value;
    if (restored && environment.firebaseDbUrl && environment.firebaseApiKey) {
      this.syncFirebaseDisplayNameAndProfile(restored, false).subscribe((synced) => {
        this.persistSession(synced);
      });
    }
  }

  get currentUserId(): string | null {
    return this.sessionSubject.value?.user.id ?? null;
  }

  get currentUser() {
    return this.sessionSubject.value?.user ?? null;
  }

  isAuthenticated(): boolean {
    return Boolean(this.sessionSubject.value?.token);
  }

  register(payload: RegisterPayload): Observable<AuthSession> {
    if (environment.firebaseApiKey) {
      const url = `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${environment.firebaseApiKey}`;
      return this.http
        .post<FirebaseAuthRestResponse>(url, {
          email: payload.email.trim(),
          password: payload.password,
          displayName: payload.name.trim(),
          returnSecureToken: true
        })
        .pipe(
          map((res) => this.toSession(res, payload.name.trim())),
          switchMap((session) => this.syncFirebaseDisplayNameAndProfile(session, true)),
          tap((session) => this.persistSession(session)),
          catchError((err: HttpErrorResponse) =>
            throwError(() => ({ ...err, error: { message: mapFirebaseAuthError(err) } }))
          )
        );
    }

    return this.http
      .post<AuthSession>('/api/auth/register', payload)
      .pipe(tap((session) => this.persistSession(session)));
  }

  login(credentials: LoginCredentials): Observable<AuthSession> {
    if (environment.firebaseApiKey) {
      const url = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${environment.firebaseApiKey}`;
      return this.http
        .post<FirebaseAuthRestResponse>(url, {
          email: credentials.email.trim(),
          password: credentials.password,
          returnSecureToken: true
        })
        .pipe(
          map((res) => this.toSession(res)),
          switchMap((session) => this.syncFirebaseDisplayNameAndProfile(session, false)),
          tap((session) => this.persistSession(session)),
          catchError((err: HttpErrorResponse) =>
            throwError(() => ({ ...err, error: { message: mapFirebaseAuthError(err) } }))
          )
        );
    }

    return this.http
      .post<AuthSession>('/api/auth/login', credentials)
      .pipe(tap((session) => this.persistSession(session)));
  }

  loginDemo(email: string, password: string): Observable<AuthSession> {
    if (!environment.firebaseApiKey) {
      return this.login({ email, password });
    }

    const signInUrl = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${environment.firebaseApiKey}`;
    const signUpUrl = `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${environment.firebaseApiKey}`;

    return this.http
      .post<FirebaseAuthRestResponse>(signInUrl, { email, password, returnSecureToken: true })
      .pipe(
        map((res) => this.toSession(res, 'Alex Morgan')),
        switchMap((session) => this.syncFirebaseDisplayNameAndProfile(session, false)),
        catchError(() =>
          this.http
            .post<FirebaseAuthRestResponse>(signUpUrl, {
              email,
              password,
              displayName: 'Alex Morgan',
              returnSecureToken: true
            })
            .pipe(
              map((res) => this.toSession(res, 'Alex Morgan')),
              switchMap((session) => this.syncFirebaseDisplayNameAndProfile(session, true))
            )
        ),
        switchMap((session) =>
          environment.firebaseDbUrl ? this.seedDemoDataIfEmpty(session) : of(session)
        ),
        tap((session) => this.persistSession(session)),
        catchError((err: HttpErrorResponse) =>
          throwError(() => ({ ...err, error: { message: mapFirebaseAuthError(err) } }))
        )
      );
  }

  seedSampleDataForCurrentUser(): Observable<boolean> {
    const session = this.sessionSubject.value;
    if (!session || !environment.firebaseDbUrl) {
      return of(false);
    }
    return this.seedDemoDataIfEmpty(session).pipe(map(() => true));
  }

  refreshToken(): Observable<string> {
    const current = this.sessionSubject.value;
    if (!current?.refreshToken || !environment.firebaseApiKey) {
      return throwError(() => new Error('No refresh token available.'));
    }

    const url = `https://securetoken.googleapis.com/v1/token?key=${environment.firebaseApiKey}`;
    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: current.refreshToken
    });

    return this.http
      .post<FirebaseRefreshResponse>(url, body.toString(), {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      })
      .pipe(
        map((res) => {
          const expiresInSec = Number(res.expires_in || 3600);
          const updated: AuthSession = {
            ...current,
            token: res.id_token,
            refreshToken: res.refresh_token,
            expiresAt: Date.now() + expiresInSec * 1000
          };
          this.persistSession(updated);
          return updated.token;
        }),
        catchError((err) => {
          this.logout();
          return throwError(() => err);
        })
      );
  }

  logout(): void {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    this.sessionSubject.next(null);
    this.router.navigate(['/login']);
  }

  private toSession(res: FirebaseAuthRestResponse, fallbackName?: string): AuthSession {
    const expiresInSec = Number(res.expiresIn || 3600);
    return {
      token: res.idToken,
      refreshToken: res.refreshToken,
      expiresAt: Date.now() + expiresInSec * 1000,
      user: {
        id: res.localId,
        name: res.displayName || fallbackName || res.email.split('@')[0],
        email: res.email,
        createdAt: new Date().toISOString()
      }
    };
  }

  private syncFirebaseDisplayNameAndProfile(
    session: AuthSession,
    isNewRegistration: boolean
  ): Observable<AuthSession> {
    const updateDisplayName$ =
      isNewRegistration && environment.firebaseApiKey
        ? this.http
            .post(
              `https://identitytoolkit.googleapis.com/v1/accounts:update?key=${environment.firebaseApiKey}`,
              {
                idToken: session.token,
                displayName: session.user.name,
                returnSecureToken: false
              }
            )
            .pipe(catchError(() => of(null)))
        : of(null);

    return updateDisplayName$.pipe(
      switchMap(() => {
        if (!environment.firebaseDbUrl) return of(session);
        const dbBase = environment.firebaseDbUrl.replace(/\/$/, '');
        const profileUrl = `${dbBase}/users/${session.user.id}/profile.json`;

        return this.http
          .get<{ name?: string; email?: string; createdAt?: string } | null>(profileUrl, {
            params: { auth: session.token }
          })
          .pipe(
            switchMap((existing) => {
              const resolvedName = existing?.name || session.user.name;
              const profilePayload = {
                name: resolvedName,
                email: session.user.email,
                createdAt: existing?.createdAt || session.user.createdAt,
                lastLoginAt: new Date().toISOString()
              };
              const updatedSession: AuthSession = {
                ...session,
                user: { ...session.user, name: resolvedName }
              };
              return this.http
                .patch(profileUrl, profilePayload, { params: { auth: session.token } })
                .pipe(
                  map(() => updatedSession),
                  catchError(() => of(updatedSession))
                );
            }),
            catchError(() => of(session))
          );
      })
    );
  }

  private seedDemoDataIfEmpty(session: AuthSession): Observable<AuthSession> {
    const dbBase = environment.firebaseDbUrl.replace(/\/$/, '');
    const userUrl = `${dbBase}/users/${session.user.id}.json`;

    return this.http
      .get<Record<string, unknown> | null>(userUrl, { params: { auth: session.token } })
      .pipe(
        switchMap((existing) => {
          const hasFinancialData = Boolean(
            existing &&
              (existing['incomes'] ||
                existing['expenses'] ||
                existing['budgets'] ||
                existing['goals'])
          );
          if (hasFinancialData) {
            return of(session);
          }

          const curMonth = formatMonthOffset(0);
          const seedPayload = {
            profile: {
              name: session.user.name,
              email: session.user.email,
              createdAt: session.user.createdAt,
              lastLoginAt: new Date().toISOString()
            },
            incomes: {
              inc_1: { source: 'Primary Salary', amount: 5400, date: dateInMonth(0, 1), isRecurring: true, notes: 'Monthly net payroll' },
              inc_2: { source: 'UI Consulting', amount: 1150, date: dateInMonth(0, 11), isRecurring: false, notes: 'Design system audit' },
              inc_3: { source: 'Primary Salary', amount: 5400, date: dateInMonth(-1, 1), isRecurring: true },
              inc_4: { source: 'Primary Salary', amount: 5200, date: dateInMonth(-2, 1), isRecurring: true }
            },
            expenses: {
              exp_1: { title: 'Apartment Rent', amount: 1650, category: 'Housing', date: dateInMonth(0, 2), isRecurring: true, frequency: 'monthly', notes: 'Auto-debit' },
              exp_2: { title: 'Whole Foods & Groceries', amount: 485, category: 'Food', date: dateInMonth(0, 6), isRecurring: false },
              exp_3: { title: 'Electric & Fiber Internet', amount: 175, category: 'Utilities', date: dateInMonth(0, 8), isRecurring: true, frequency: 'monthly' },
              exp_4: { title: 'Metro Pass & Fuel', amount: 145, category: 'Transport', date: dateInMonth(0, 9), isRecurring: true, frequency: 'monthly' },
              exp_5: { title: 'Dinner & Coffee Runs', amount: 220, category: 'Food', date: dateInMonth(0, 12), isRecurring: false },
              exp_6: { title: 'Streaming & Cloud Tools', amount: 68, category: 'Entertainment', date: dateInMonth(0, 14), isRecurring: true, frequency: 'monthly' },
              exp_7: { title: 'Dental Checkup', amount: 190, category: 'Healthcare', date: dateInMonth(0, 15), isRecurring: false },
              exp_8: { title: 'Apartment Rent', amount: 1650, category: 'Housing', date: dateInMonth(-1, 2), isRecurring: true, frequency: 'monthly' },
              exp_9: { title: 'Groceries & Dining', amount: 640, category: 'Food', date: dateInMonth(-1, 11), isRecurring: false },
              exp_10: { title: 'Apartment Rent', amount: 1650, category: 'Housing', date: dateInMonth(-2, 2), isRecurring: true, frequency: 'monthly' }
            },
            budgets: {
              bud_1: { month: curMonth, category: 'Housing', limit: 1700 },
              bud_2: { month: curMonth, category: 'Food', limit: 650 },
              bud_3: { month: curMonth, category: 'Transport', limit: 200 },
              bud_4: { month: curMonth, category: 'Utilities', limit: 220 },
              bud_5: { month: curMonth, category: 'Entertainment', limit: 180 },
              bud_6: { month: curMonth, category: 'Healthcare', limit: 150 }
            },
            goals: {
              goal_1: { title: 'Emergency Reserve (6 Mo)', type: 'savings', targetAmount: 15000, currentAmount: 11250, deadline: '2027-06-30' },
              goal_2: { title: 'Kyoto Autumn Trip', type: 'savings', targetAmount: 4500, currentAmount: 2900, deadline: '2027-10-15' },
              goal_3: { title: 'Student Loan Payoff', type: 'debt', targetAmount: 8000, currentAmount: 5400, deadline: '2027-12-01' }
            }
          };

          return this.http
            .patch(userUrl, seedPayload, { params: { auth: session.token } })
            .pipe(map(() => session));
        }),
        catchError(() => of(session))
      );
  }

  private persistSession(session: AuthSession): void {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    this.sessionSubject.next(session);
  }

  private restoreSession(): AuthSession | null {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthSession;
    } catch {
      return null;
    }
  }
}
