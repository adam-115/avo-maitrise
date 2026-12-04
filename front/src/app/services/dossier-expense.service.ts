import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ExpenseCategoryService } from './expense-category.service';

export type ExpenseWorkflowStatus =
  | 'NOT_APPLICABLE'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'REIMBURSED'
  | 'TO_REIMBURSE';

export interface DossierExpense {
  id?: number;
  dossierId: number;
  dossierReference?: string;
  dossierTitre?: string;
  invoiceId?: number | null;
  invoiceNumber?: string | null;
  expenseDate: string;
  category: string;
  description: string;
  quantity: number;
  unitAmount: number;
  totalAmount?: number;
  vatApplicable: boolean;
  billable: boolean;
  status?: string;
  receiptFileName?: string | null;
  receiptContentType?: string | null;
  hasReceipt?: boolean;
  paidByType: 'LAWYER' | 'CABINET';
  paidByUserId?: string | null;
  paidByUserName?: string | null;
  reimbursementStatus?: ExpenseWorkflowStatus;
  reimbursedAt?: string | null;
  workflowComment?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  invoiceTitle?: string | null;
  invoiceDescription?: string | null;
  showCategoryOnInvoice?: boolean;
  showDescriptionOnInvoice?: boolean;
  showQuantityOnInvoice?: boolean;
  displayOrder?: number | null;
  creationDate?: string;
}

export const EXPENSE_CATEGORIES: Array<{ code: string; label: string; defaultVatApplicable: boolean }> = [
  { code: 'HUISSIER', label: 'Huissier de justice', defaultVatApplicable: false },
  { code: 'DEPLACEMENT', label: 'Déplacement / Kilométrique', defaultVatApplicable: true },
  { code: 'PARKING', label: 'Parking / Péage', defaultVatApplicable: true },
  { code: 'PHOTOCOPIE', label: 'Photocopies / Impressions', defaultVatApplicable: true },
  { code: 'TIMBRE_GREFFE', label: 'Frais de greffe / Timbres', defaultVatApplicable: false },
  { code: 'COURRIER', label: 'Courrier recommandé / Envoi', defaultVatApplicable: true },
  { code: 'AUTRE', label: 'Autre frais', defaultVatApplicable: true }
];

@Injectable({
  providedIn: 'root'
})
export class DossierExpenseService {
  private readonly http = inject(HttpClient);
  private readonly expenseCategoryService = inject(ExpenseCategoryService);
  private readonly apiUrl = environment.apiUrl + 'dossier-expenses';

  getByDossier(dossierId: number): Observable<DossierExpense[]> {
    return this.http.get<DossierExpense[]>(`${this.apiUrl}/dossier/${dossierId}`);
  }

  getUnbilledByDossier(dossierId: number): Observable<DossierExpense[]> {
    return this.http.get<DossierExpense[]>(`${this.apiUrl}/dossier/${dossierId}/unbilled`);
  }

  getByInvoice(invoiceId: number): Observable<DossierExpense[]> {
    return this.http.get<DossierExpense[]>(`${this.apiUrl}/invoice/${invoiceId}`);
  }

  getForReimbursement(filters: {
    paidByType?: string;
    paidByUserId?: string;
    reimbursementStatus?: string;
    startDate?: string;
    endDate?: string;
  }): Observable<DossierExpense[]> {
    let params = new HttpParams();
    if (filters.paidByType) params = params.set('paidByType', filters.paidByType);
    if (filters.paidByUserId) params = params.set('paidByUserId', filters.paidByUserId);
    if (filters.reimbursementStatus) params = params.set('reimbursementStatus', filters.reimbursementStatus);
    if (filters.startDate) params = params.set('startDate', filters.startDate);
    if (filters.endDate) params = params.set('endDate', filters.endDate);
    return this.http.get<DossierExpense[]>(`${this.apiUrl}/reimbursements`, { params });
  }

  create(expense: DossierExpense): Observable<DossierExpense> {
    return this.http.post<DossierExpense>(this.apiUrl, expense);
  }

  update(id: number, expense: DossierExpense): Observable<DossierExpense> {
    return this.http.put<DossierExpense>(`${this.apiUrl}/${id}`, expense);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  uploadReceipt(id: number, file: File): Observable<DossierExpense> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<DossierExpense>(`${this.apiUrl}/${id}/receipt`, formData);
  }

  deleteReceipt(id: number): Observable<DossierExpense> {
    return this.http.delete<DossierExpense>(`${this.apiUrl}/${id}/receipt`);
  }

  downloadReceipt(id: number, inline = false): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/${id}/receipt?inline=${inline}`, { responseType: 'blob' });
  }

  updateReimbursement(id: number, reimbursementStatus: ExpenseWorkflowStatus, comment?: string): Observable<DossierExpense> {
    return this.http.patch<DossierExpense>(`${this.apiUrl}/${id}/reimbursement`, {
      reimbursementStatus,
      comment: comment || ''
    });
  }

  bulkReimburse(ids: number[], comment?: string): Observable<DossierExpense[]> {
    return this.http.post<DossierExpense[]>(`${this.apiUrl}/reimbursements/bulk`, {
      ids,
      comment: comment || ''
    });
  }

  getCategoryLabel(code?: string): string {
    this.expenseCategoryService.ensureLoaded();
    return this.expenseCategoryService.getLabel(code);
  }
}
