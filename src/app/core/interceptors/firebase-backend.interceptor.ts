import {
  HttpBackend,
  HttpClient,
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpResponse
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, catchError, delay, of, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Budget, Expense, Goal, Income } from '../models/finance.model';
import { AuthSession, User } from '../models/user.model';

interface StoredUser extends User {
  passwordHash: string;
}

interface LocalDatabase {
  users: Record<string, StoredUser>;
  data: Record<
    string,
    {
      expenses: Record<string, Omit<Expense, 'id'>>;
      incomes: Record<string, Omit<Income, 'id'>>;
      budgets: Record<string, Omit<Budget, 'id'>>;
      goals: Record<string, Omit<Goal, 'id'>>;
    }
  >;
}

const STORAGE_KEY = 'ledgerflow_local_db_v1';

function simpleHash(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return `h_${Math.abs(hash).toString(36)}`;
}

function generateId(prefix = 'id'): string {
  return `-${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function formatMonthOffset(offsetMonths: number): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offsetMonths);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function dateInMonth(offsetMonths: number, day: number): string {
  const ym = formatMonthOffset(offsetMonths);
  const clampedDay = String(Math.min(day, 28)).padStart(2, '0');
  return `${ym}-${clampedDay}`;
}

function createInitialDb(): LocalDatabase {
  const demoUid = 'demo-user-01';
  const curMonth = formatMonthOffset(0);

  return {
    users: {
      [demoUid]: {
        id: demoUid,
        name: 'Alex Morgan',
        email: 'demo@ledgerflow.app',
        passwordHash: simpleHash('demo1234'),
        createdAt: new Date().toISOString()
      }
    },
    data: {
      [demoUid]: {
        incomes: {
          inc_1: { source: 'Primary Salary', amount: 5400, date: dateInMonth(0, 1), isRecurring: true, notes: 'Monthly net payroll' },
          inc_2: { source: 'UI Consulting', amount: 1150, date: dateInMonth(0, 11), isRecurring: false, notes: 'Design system audit' },
          inc_3: { source: 'Primary Salary', amount: 5400, date: dateInMonth(-1, 1), isRecurring: true },
          inc_4: { source: 'Freelance Sprint', amount: 850, date: dateInMonth(-1, 18), isRecurring: false },
          inc_5: { source: 'Primary Salary', amount: 5200, date: dateInMonth(-2, 1), isRecurring: true },
          inc_6: { source: 'Primary Salary', amount: 5200, date: dateInMonth(-3, 1), isRecurring: true }
        },
        expenses: {
          exp_1: { title: 'Apartment Rent', amount: 1650, category: 'Housing', date: dateInMonth(0, 2), isRecurring: true, frequency: 'monthly', notes: 'Auto-debit' },
          exp_2: { title: 'Whole Foods & Groceries', amount: 485, category: 'Food', date: dateInMonth(0, 6), isRecurring: false },
          exp_3: { title: 'Electric & Fiber Internet', amount: 175, category: 'Utilities', date: dateInMonth(0, 8), isRecurring: true, frequency: 'monthly' },
          exp_4: { title: 'Metro Pass & Fuel', amount: 145, category: 'Transport', date: dateInMonth(0, 9), isRecurring: true, frequency: 'monthly' },
          exp_5: { title: 'Dinner & Coffee Runs', amount: 220, category: 'Food', date: dateInMonth(0, 12), isRecurring: false },
          exp_6: { title: 'Streaming & Cloud Tools', amount: 68, category: 'Entertainment', date: dateInMonth(0, 14), isRecurring: true, frequency: 'monthly' },
          exp_7: { title: 'Dental Checkup', amount: 190, category: 'Healthcare', date: dateInMonth(0, 15), isRecurring: false },
          exp_8: { title: 'Winter Jacket', amount: 240, category: 'Shopping', date: dateInMonth(0, 16), isRecurring: false },
          exp_9: { title: 'Apartment Rent', amount: 1650, category: 'Housing', date: dateInMonth(-1, 2), isRecurring: true, frequency: 'monthly' },
          exp_10: { title: 'Groceries & Dining', amount: 640, category: 'Food', date: dateInMonth(-1, 11), isRecurring: false },
          exp_11: { title: 'Utilities & Transport', amount: 310, category: 'Utilities', date: dateInMonth(-1, 14), isRecurring: true, frequency: 'monthly' },
          exp_12: { title: 'Apartment Rent', amount: 1650, category: 'Housing', date: dateInMonth(-2, 2), isRecurring: true, frequency: 'monthly' },
          exp_13: { title: 'Groceries & Market', amount: 590, category: 'Food', date: dateInMonth(-2, 13), isRecurring: false },
          exp_14: { title: 'Flight & Weekend Trip', amount: 720, category: 'Entertainment', date: dateInMonth(-2, 20), isRecurring: false },
          exp_15: { title: 'Apartment Rent', amount: 1650, category: 'Housing', date: dateInMonth(-3, 2), isRecurring: true, frequency: 'monthly' },
          exp_16: { title: 'Groceries & Household', amount: 560, category: 'Food', date: dateInMonth(-3, 9), isRecurring: false }
        },
        budgets: {
          bud_1: { month: curMonth, category: 'Housing', limit: 1700 },
          bud_2: { month: curMonth, category: 'Food', limit: 650 },
          bud_3: { month: curMonth, category: 'Transport', limit: 200 },
          bud_4: { month: curMonth, category: 'Utilities', limit: 220 },
          bud_5: { month: curMonth, category: 'Entertainment', limit: 180 },
          bud_6: { month: curMonth, category: 'Healthcare', limit: 150 },
          bud_7: { month: curMonth, category: 'Shopping', limit: 300 }
        },
        goals: {
          goal_1: { title: 'Emergency Reserve (6 Mo)', type: 'savings', targetAmount: 15000, currentAmount: 11250, deadline: '2027-06-30' },
          goal_2: { title: 'Kyoto Autumn Trip', type: 'savings', targetAmount: 4500, currentAmount: 2900, deadline: '2027-10-15' },
          goal_3: { title: 'Student Loan Payoff', type: 'debt', targetAmount: 8000, currentAmount: 5400, deadline: '2027-12-01' }
        }
      }
    }
  };
}

function readDb(): LocalDatabase {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const initial = createInitialDb();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
  try {
    return JSON.parse(raw) as LocalDatabase;
  } catch {
    const initial = createInitialDb();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
}

function writeDb(db: LocalDatabase): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function errorResponse(status: number, message: string): Observable<never> {
  return throwError(
    () =>
      new HttpErrorResponse({
        status,
        statusText: message,
        error: { message }
      })
  );
}

export const firebaseBackendInterceptor: HttpInterceptorFn = (req, next) => {
  const httpBackend = inject(HttpBackend);

  // Real Firebase mode when environment.firebaseDbUrl is configured
  if (environment.firebaseDbUrl && req.url.startsWith(environment.firebaseDbUrl)) {
    const sessionRaw = localStorage.getItem('ledgerflow_session_v1');
    if (sessionRaw) {
      try {
        const session = JSON.parse(sessionRaw) as AuthSession;
        const attachAuth = (token: string) =>
          req.params.has('auth') ? req : req.clone({ setParams: { auth: token } });

        if (session.token) {
          return next(attachAuth(session.token)).pipe(
            catchError((err: HttpErrorResponse) => {
              if (err.status === 401 && session.refreshToken && environment.firebaseApiKey) {
                const rawHttp = new HttpClient(httpBackend);
                const refreshUrl = `https://securetoken.googleapis.com/v1/token?key=${environment.firebaseApiKey}`;
                const body = new URLSearchParams({
                  grant_type: 'refresh_token',
                  refresh_token: session.refreshToken
                });

                return rawHttp
                  .post<{ id_token: string; refresh_token: string; expires_in: string }>(
                    refreshUrl,
                    body.toString(),
                    { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
                  )
                  .pipe(
                    switchMap((res) => {
                      const updated: AuthSession = {
                        ...session,
                        token: res.id_token,
                        refreshToken: res.refresh_token,
                        expiresAt: Date.now() + Number(res.expires_in || 3600) * 1000
                      };
                      localStorage.setItem('ledgerflow_session_v1', JSON.stringify(updated));
                      return next(req.clone({ setParams: { auth: updated.token } }));
                    })
                  );
              }
              return throwError(() => err);
            })
          );
        }
      } catch {
        // Ignore malformed session
      }
    }
    return next(req);
  }

  // Local Firebase-compatible REST simulation
  if (req.url === '/api/auth/register' && req.method === 'POST') {
    const body = req.body as { name: string; email: string; password: string };
    const db = readDb();
    const emailNorm = body.email.trim().toLowerCase();
    const duplicate = Object.values(db.users).some((u) => u.email.toLowerCase() === emailNorm);
    if (duplicate) {
      return errorResponse(409, 'An account with this email already exists.');
    }

    const uid = generateId('usr');
    const newUser: StoredUser = {
      id: uid,
      name: body.name.trim(),
      email: emailNorm,
      passwordHash: simpleHash(body.password),
      createdAt: new Date().toISOString()
    };

    db.users[uid] = newUser;
    db.data[uid] = { expenses: {}, incomes: {}, budgets: {}, goals: {} };
    writeDb(db);

    const { passwordHash: _, ...publicUser } = newUser;
    const session: AuthSession = { user: publicUser, token: `local-jwt-${uid}` };
    return of(new HttpResponse({ status: 201, body: session })).pipe(delay(120));
  }

  if (req.url === '/api/auth/login' && req.method === 'POST') {
    const body = req.body as { email: string; password: string };
    const db = readDb();
    const emailNorm = body.email.trim().toLowerCase();
    const match = Object.values(db.users).find((u) => u.email.toLowerCase() === emailNorm);

    if (!match || match.passwordHash !== simpleHash(body.password)) {
      return errorResponse(401, 'Invalid email or password.');
    }

    const { passwordHash: _, ...publicUser } = match;
    const session: AuthSession = { user: publicUser, token: `local-jwt-${match.id}` };
    return of(new HttpResponse({ status: 200, body: session })).pipe(delay(120));
  }

  // Match /api/firebase/users/{uid}/{collection}.json or .../users/{uid}/{collection}/{id}.json
  const fbMatch = req.url.match(
    /^\/api\/firebase\/users\/([^/]+)\/(expenses|incomes|budgets|goals)(?:\/([^/.]+))?\.json$/
  );

  if (fbMatch) {
    const [, uid, collection, itemId] = fbMatch;
    const db = readDb();
    if (!db.data[uid]) {
      db.data[uid] = { expenses: {}, incomes: {}, budgets: {}, goals: {} };
    }
    const bucket = db.data[uid][collection as 'expenses' | 'incomes' | 'budgets' | 'goals'] as Record<
      string,
      Record<string, unknown>
    >;

    if (req.method === 'GET' && !itemId) {
      return of(new HttpResponse({ status: 200, body: { ...bucket } })).pipe(delay(60));
    }

    if (req.method === 'POST' && !itemId) {
      const id = generateId(collection.slice(0, 3));
      bucket[id] = { ...(req.body as Record<string, unknown>) };
      writeDb(db);
      return of(new HttpResponse({ status: 200, body: { name: id } })).pipe(delay(60));
    }

    if (req.method === 'PATCH' && itemId) {
      bucket[itemId] = { ...(bucket[itemId] ?? {}), ...(req.body as Record<string, unknown>) };
      writeDb(db);
      return of(new HttpResponse({ status: 200, body: bucket[itemId] })).pipe(delay(60));
    }

    if (req.method === 'DELETE' && itemId) {
      delete bucket[itemId];
      writeDb(db);
      return of(new HttpResponse({ status: 200, body: null })).pipe(delay(60));
    }
  }

  return next(req);
};
