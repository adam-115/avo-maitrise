import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface ActiveClientsCount {
    count: number;
}

export interface ActiveDossiersCount {
    count: number;
}

export interface UnbilledMinutes {
    count: number;
}

export interface UnbilledAmounts {
    ht: number;
    ttc: number;
}

export interface UnbilledDossierSummary {
    dossierId: number;
    dossierTitre: string;
    referenceInterne: string;
    clientId: number;
    clientName: string;
    unbilledMinutes: number;
    unbilledAmountHT: number;
    assistanceJudiciaire?: boolean;
    referenceAssistanceJudiciaire?: string | null;
}

export interface VatRateBreakdown {
    taxRate: number;
    documentCount: number;
    baseHT: number;
    vatAmount: number;
    totalTTC: number;
}

export interface VatEntry {
    invoiceId: number;
    numeroFacture: string;
    invoiceType: 'FACTURE' | 'CREDIT_NOTE' | string;
    status: string;
    issueDate: string;
    clientName: string;
    dossierRef: string;
    baseHT: number;
    taxRate: number;
    vatAmount: number;
    totalTTC: number;
}

export interface VatSummary {
    startDate?: string;
    endDate?: string;
    regime: 'ISSUED' | 'PAID' | string;
    totalInvoicesCount: number;
    totalCreditNotesCount: number;
    totalBaseHT: number;
    totalVatCollected: number;
    totalTTC: number;
    byRate: VatRateBreakdown[];
    entries: VatEntry[];
}

export interface LawyerPrestationSummary {
    lawyerId: number | null;
    lawyerName: string;
    prestationCount: number;
    totalMinutes: number;
    unbilledMinutes: number;
    billedMinutes: number;
    totalAmountHT: number;
}

export interface PrestationTrackingItem {
    id: number;
    serviceDate: string;
    creationDate: string;
    dossierId: number | null;
    dossierRef: string;
    dossierTitre: string;
    clientName: string;
    typeCode: string;
    typeDescription: string;
    info: string;
    nbrOfMinutes: number;
    amountHT: number;
    status: string;
    doneById: number | null;
    doneByName: string | null;
    createdById: number | null;
    createdByName: string | null;
    assistanceJudiciaire?: boolean;
    referenceAssistanceJudiciaire?: string | null;
}

export interface PrestationTracking {
    totalCount: number;
    totalMinutes: number;
    unbilledMinutes: number;
    billedMinutes: number;
    totalAmountHT: number;
    byLawyer: LawyerPrestationSummary[];
    items: PrestationTrackingItem[];
}

@Injectable({
    providedIn: 'root'
})
export class BillingDashboardService {
    private readonly http = inject(HttpClient);
    private readonly apiUrl = environment.apiUrl + 'dashboard/billing';

    getActiveClientsCount(): Observable<ActiveClientsCount> {
        return this.http.get<ActiveClientsCount>(`${this.apiUrl}/active-clients-count`);
    }

    getActiveDossiersCount(): Observable<ActiveDossiersCount> {
        return this.http.get<ActiveDossiersCount>(`${this.apiUrl}/active-dossiers-count`);
    }

    getUnbilledMinutes(startDate?: string, endDate?: string): Observable<{count: number}> {
        let params = new HttpParams();
        if (startDate) params = params.set('startDate', startDate);
        if (endDate) params = params.set('endDate', endDate);
        return this.http.get<{count: number}>(`${this.apiUrl}/unbilled-minutes`, { params });
    }

    getBilledMinutes(startDate?: string, endDate?: string): Observable<{count: number}> {
        let params = new HttpParams();
        if (startDate) params = params.set('startDate', startDate);
        if (endDate) params = params.set('endDate', endDate);
        return this.http.get<{count: number}>(`${this.apiUrl}/billed-minutes`, { params });
    }

    getUnbilledAmounts(startDate?: string, endDate?: string): Observable<{ht: number, ttc: number}> {
        let params = new HttpParams();
        if (startDate) params = params.set('startDate', startDate);
        if (endDate) params = params.set('endDate', endDate);
        return this.http.get<{ht: number, ttc: number}>(`${this.apiUrl}/unbilled-amounts`, { params });
    }

    getBilledAmounts(startDate?: string, endDate?: string): Observable<{ht: number, ttc: number}> {
        let params = new HttpParams();
        if (startDate) params = params.set('startDate', startDate);
        if (endDate) params = params.set('endDate', endDate);
        return this.http.get<{ht: number, ttc: number}>(`${this.apiUrl}/billed-amounts`, { params });
    }

    getPendingMinutes(startDate?: string, endDate?: string): Observable<{count: number}> {
        let params = new HttpParams();
        if (startDate) params = params.set('startDate', startDate);
        if (endDate) params = params.set('endDate', endDate);
        return this.http.get<{count: number}>(`${this.apiUrl}/pending-minutes`, { params });
    }

    getPendingAmounts(startDate?: string, endDate?: string): Observable<{ht: number, ttc: number}> {
        let params = new HttpParams();
        if (startDate) params = params.set('startDate', startDate);
        if (endDate) params = params.set('endDate', endDate);
        return this.http.get<{ht: number, ttc: number}>(`${this.apiUrl}/pending-amounts`, { params });
    }

    getCancelledMinutes(startDate?: string, endDate?: string): Observable<{count: number}> {
        let params = new HttpParams();
        if (startDate) params = params.set('startDate', startDate);
        if (endDate) params = params.set('endDate', endDate);
        return this.http.get<{count: number}>(`${this.apiUrl}/cancelled-minutes`, { params });
    }

    getCancelledAmounts(startDate?: string, endDate?: string): Observable<{ht: number, ttc: number}> {
        let params = new HttpParams();
        if (startDate) params = params.set('startDate', startDate);
        if (endDate) params = params.set('endDate', endDate);
        return this.http.get<{ht: number, ttc: number}>(`${this.apiUrl}/cancelled-amounts`, { params });
    }

    getUnbilledByDossier(startDate?: string, endDate?: string): Observable<UnbilledDossierSummary[]> {
        let params = new HttpParams();
        if (startDate) params = params.set('startDate', startDate);
        if (endDate) params = params.set('endDate', endDate);
        return this.http.get<UnbilledDossierSummary[]>(`${this.apiUrl}/unbilled-by-dossier`, { params });
    }

    getVatSummary(startDate?: string, endDate?: string, regime: 'ISSUED' | 'PAID' = 'ISSUED'): Observable<VatSummary> {
        let params = new HttpParams().set('regime', regime);
        if (startDate) params = params.set('startDate', startDate);
        if (endDate) params = params.set('endDate', endDate);
        return this.http.get<VatSummary>(`${this.apiUrl}/vat-summary`, { params });
    }

    downloadVatSummaryCsv(startDate?: string, endDate?: string, regime: 'ISSUED' | 'PAID' = 'ISSUED'): Observable<Blob> {
        let params = new HttpParams().set('regime', regime);
        if (startDate) params = params.set('startDate', startDate);
        if (endDate) params = params.set('endDate', endDate);
        return this.http.get(`${this.apiUrl}/vat-summary/csv`, { params, responseType: 'blob' });
    }

    downloadVatSummaryPdf(startDate?: string, endDate?: string, regime: 'ISSUED' | 'PAID' = 'ISSUED', inline = false): Observable<Blob> {
        let params = new HttpParams().set('regime', regime).set('inline', String(inline));
        if (startDate) params = params.set('startDate', startDate);
        if (endDate) params = params.set('endDate', endDate);
        return this.http.get(`${this.apiUrl}/vat-summary/pdf`, { params, responseType: 'blob' });
    }

    getPrestationsTracking(filters: {
        startDate?: string;
        endDate?: string;
        lawyerId?: number | null;
        status?: string;
        assistanceJudiciaireOnly?: boolean;
    }): Observable<PrestationTracking> {
        let params = new HttpParams();
        if (filters.startDate) params = params.set('startDate', filters.startDate);
        if (filters.endDate) params = params.set('endDate', filters.endDate);
        if (filters.lawyerId) params = params.set('lawyerId', String(filters.lawyerId));
        if (filters.status && filters.status !== 'ALL') params = params.set('status', filters.status);
        if (filters.assistanceJudiciaireOnly) params = params.set('assistanceJudiciaireOnly', 'true');
        return this.http.get<PrestationTracking>(`${this.apiUrl}/prestations-tracking`, { params });
    }

    downloadPrestationsTrackingCsv(filters: {
        startDate?: string;
        endDate?: string;
        lawyerId?: number | null;
        status?: string;
        assistanceJudiciaireOnly?: boolean;
    }): Observable<Blob> {
        let params = new HttpParams();
        if (filters.startDate) params = params.set('startDate', filters.startDate);
        if (filters.endDate) params = params.set('endDate', filters.endDate);
        if (filters.lawyerId) params = params.set('lawyerId', String(filters.lawyerId));
        if (filters.status && filters.status !== 'ALL') params = params.set('status', filters.status);
        if (filters.assistanceJudiciaireOnly) params = params.set('assistanceJudiciaireOnly', 'true');
        return this.http.get(`${this.apiUrl}/prestations-tracking/csv`, { params, responseType: 'blob' });
    }
}
