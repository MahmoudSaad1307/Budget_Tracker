import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { BehaviorSubject, Observable, catchError, distinctUntilChanged, map, of, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';

export abstract class BaseFirebaseCollectionService<T extends { id?: string }> {
  protected readonly http = inject(HttpClient);
  protected readonly authService = inject(AuthService);

  protected readonly itemsSubject = new BehaviorSubject<T[]>([]);
  readonly items$ = this.itemsSubject.asObservable();

  protected readonly loadingSubject = new BehaviorSubject<boolean>(false);
  readonly loading$ = this.loadingSubject.asObservable();

  protected readonly errorSubject = new BehaviorSubject<string | null>(null);
  readonly error$ = this.errorSubject.asObservable();

  constructor(private readonly collectionName: 'expenses' | 'incomes' | 'budgets' | 'goals') {
    // Reload whenever the authenticated user changes
    this.authService.session$
      .pipe(
        map((s) => s?.user.id ?? null),
        distinctUntilChanged()
      )
      .subscribe((uid) => {
        if (uid) {
          this.loadAll().subscribe();
        } else {
          this.itemsSubject.next([]);
          this.errorSubject.next(null);
        }
      });
  }

  protected get baseUrl(): string {
    const uid = this.authService.currentUserId;
    if (!uid) {
      throw new Error('User must be authenticated to access financial records.');
    }
    const root = environment.firebaseDbUrl
      ? `${environment.firebaseDbUrl.replace(/\/$/, '')}/users/${uid}`
      : `/api/firebase/users/${uid}`;
    return `${root}/${this.collectionName}`;
  }

  loadAll(): Observable<T[]> {
    if (!this.authService.currentUserId) {
      this.itemsSubject.next([]);
      return of([]);
    }

    this.loadingSubject.next(true);
    this.errorSubject.next(null);
    return this.http.get<Record<string, Omit<T, 'id'>> | null>(`${this.baseUrl}.json`).pipe(
      map((res) => {
        if (!res) return [];
        return Object.entries(res).map(([id, value]) => ({
          ...(value as T),
          id
        }));
      }),
      tap((items) => {
        this.itemsSubject.next(this.sortItems(items));
        this.loadingSubject.next(false);
      }),
      catchError((err) => {
        this.loadingSubject.next(false);
        this.errorSubject.next(err?.error?.error || err?.message || `Failed to load ${this.collectionName}.`);
        return of(this.itemsSubject.value);
      })
    );
  }

  create(payload: Omit<T, 'id'>): Observable<T> {
    const cleanPayload = this.stripUndefined(payload);
    this.errorSubject.next(null);
    return this.http.post<{ name: string }>(`${this.baseUrl}.json`, cleanPayload).pipe(
      map((res) => ({ ...(cleanPayload as T), id: res.name })),
      tap((created) => {
        const updated = this.sortItems([created, ...this.itemsSubject.value]);
        this.itemsSubject.next(updated);
      }),
      catchError((err) => {
        this.errorSubject.next(err?.error?.error || err?.message || `Failed to create record.`);
        return throwError(() => err);
      })
    );
  }

  update(id: string, changes: Partial<Omit<T, 'id'>>): Observable<T> {
    // Convert explicit undefined fields to null so Firebase RTDB PATCH deletes them cleanly
    const patchPayload: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(changes as Record<string, unknown>)) {
      patchPayload[k] = v === undefined ? null : v;
    }

    this.errorSubject.next(null);
    return this.http.patch<Record<string, unknown>>(`${this.baseUrl}/${id}.json`, patchPayload).pipe(
      map((res) => ({ ...(res as Partial<T>), id }) as T),
      tap((updatedItem) => {
        const updated = this.sortItems(
          this.itemsSubject.value.map((item) => {
            if (item.id !== id) return item;
            const merged = { ...item, ...updatedItem } as Record<string, unknown>;
            for (const key of Object.keys(merged)) {
              if (merged[key] === null) delete merged[key];
            }
            return merged as T;
          })
        );
        this.itemsSubject.next(updated);
      }),
      catchError((err) => {
        this.errorSubject.next(err?.error?.error || err?.message || `Failed to update record.`);
        return throwError(() => err);
      })
    );
  }

  delete(id: string): Observable<void> {
    this.errorSubject.next(null);
    return this.http.delete<null>(`${this.baseUrl}/${id}.json`).pipe(
      map(() => void 0),
      tap(() => {
        this.itemsSubject.next(this.itemsSubject.value.filter((item) => item.id !== id));
      }),
      catchError((err) => {
        this.errorSubject.next(err?.error?.error || err?.message || `Failed to delete record.`);
        return throwError(() => err);
      })
    );
  }

  getById(id: string): T | undefined {
    return this.itemsSubject.value.find((item) => item.id === id);
  }

  protected sortItems(items: T[]): T[] {
    return items;
  }

  private stripUndefined(obj: Record<string, unknown>): Record<string, unknown> {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v !== undefined) clean[k] = v;
    }
    return clean;
  }
}
