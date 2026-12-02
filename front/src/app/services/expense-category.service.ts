import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { EXPENSE_CATEGORIES } from './dossier-expense.service';

export interface ExpenseCategory {
  id?: number;
  code: string;
  label: string;
  description?: string | null;
  defaultVatApplicable: boolean;
  defaultUnitAmount?: number | null;
  actif: boolean;
  displayOrder?: number;
}

@Injectable({
  providedIn: 'root'
})
export class ExpenseCategoryService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl + 'expense-categories';

  categories = signal<ExpenseCategory[]>([]);
  private loaded = false;

  getAll(activeOnly = false): Observable<ExpenseCategory[]> {
    const url = activeOnly ? `${this.apiUrl}?activeOnly=true` : this.apiUrl;
    return this.http.get<ExpenseCategory[]>(url).pipe(
      tap(list => {
        if (!activeOnly) {
          this.categories.set(list || []);
          this.loaded = true;
        } else if (!this.loaded) {
          this.categories.set(list || []);
          this.loaded = true;
        }
      })
    );
  }

  ensureLoaded(): void {
    if (!this.loaded) {
      this.getAll(false).subscribe({ error: () => {} });
    }
  }

  create(cat: ExpenseCategory): Observable<ExpenseCategory> {
    return this.http.post<ExpenseCategory>(this.apiUrl, cat).pipe(
      tap(() => this.getAll(false).subscribe({ error: () => {} }))
    );
  }

  update(id: number, cat: ExpenseCategory): Observable<ExpenseCategory> {
    return this.http.put<ExpenseCategory>(`${this.apiUrl}/${id}`, cat).pipe(
      tap(() => this.getAll(false).subscribe({ error: () => {} }))
    );
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`).pipe(
      tap(() => this.getAll(false).subscribe({ error: () => {} }))
    );
  }

  getLabel(code?: string): string {
    if (!code) return 'Autre';
    const dynamic = this.categories().find(c => c.code.toUpperCase() === code.toUpperCase());
    if (dynamic) return dynamic.label;
    const fallback = EXPENSE_CATEGORIES.find(c => c.code.toUpperCase() === code.toUpperCase());
    return fallback ? fallback.label : code;
  }
}
