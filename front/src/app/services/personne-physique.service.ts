import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ClientPersonnePhysique } from '../appTypes';
import { AbstractCrudService } from './genericService/abstract-crud.service';

export interface IdentityCardExtractResponse {
    success: boolean;
    format?: string | null;
    nom?: string | null;
    prenom?: string | null;
    dateNaissance?: string | null;
    sexe?: string | null;
    nationalite?: string | null;
    nationaliteCode?: string | null;
    pays?: string | null;
    paysCode?: string | null;
    numeroDocument?: string | null;
    dateExpiration?: string | null;
    checksumValid: boolean;
    processingTimeMs?: number | null;
    mrzLines?: string[];
    message?: string | null;
}

@Injectable({
    providedIn: 'root'
})
export class PersonnePhysiqueService extends AbstractCrudService<ClientPersonnePhysique> {
    protected override apiUrl = environment.apiUrl + 'clients/physique';

    constructor(http: HttpClient) {
        super(http);
    }

    extractCin(file: File): Observable<IdentityCardExtractResponse> {
        const formData = new FormData();
        formData.append('file', file, file.name);
        return this.http.post<IdentityCardExtractResponse>(`${this.apiUrl}/extract-cin`, formData);
    }
}
