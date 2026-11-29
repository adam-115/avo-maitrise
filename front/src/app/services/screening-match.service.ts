import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AbstractCrudService, PaginatedResponse } from './genericService/abstract-crud.service';
import { environment } from '../../environments/environment';
import { PhotoCandidate, ScreeningMatchDTO } from '../appTypes';

@Injectable({
    providedIn: 'root'
})
export class ScreeningMatchService extends AbstractCrudService<ScreeningMatchDTO> {
    protected override apiUrl = environment.apiUrl + 'screening/matches';

    constructor(http: HttpClient) {
        super(http);
    }

    getByClientId(clientId: string | number, page: number = 0, size: number = 200, sort: string = 'createdAt,desc'): Observable<PaginatedResponse<ScreeningMatchDTO>> {
        const params = new HttpParams()
            .set('page', page.toString())
            .set('size', size.toString())
            .append('sort', sort)
            .append('sort', 'id,desc');
        return this.http.get<PaginatedResponse<ScreeningMatchDTO>>(`${this.apiUrl}/by-client/${clientId}`, { params });
    }

    processDecision(matchId: number, decision: string, comment: string, reviewer: string): Observable<ScreeningMatchDTO> {
        let params = new HttpParams()
            .set('decision', decision)
            .set('comment', comment)
            .set('reviewer', reviewer);
        return this.http.post<ScreeningMatchDTO>(`${this.apiUrl}/${matchId}/process-decision`, null, { params });
    }

    processBatchDecision(matchIds: number[], decision: string, comment: string, reviewer: string): Observable<ScreeningMatchDTO[]> {
        let params = new HttpParams()
            .set('decision', decision)
            .set('comment', comment)
            .set('reviewer', reviewer);
        return this.http.post<ScreeningMatchDTO[]>(`${this.apiUrl}/batch-decision`, matchIds, { params });
    }

    // --- Photos de la fenêtre de revue (tout passe par le serveur d'avo-maitrise) ---

    /** Recherche de photos sur internet pour la personne d'une correspondance ; rien n'est enregistré. */
    searchPhotos(name: string, functions: string[]): Observable<PhotoCandidate[]> {
        return this.http.post<PhotoCandidate[]>(environment.apiUrl + 'screening/photos/search', { name, functions });
    }

    /** Vignette d'un candidat, relayée par le serveur. */
    photoThumbnail(url: string): Observable<Blob> {
        return this.http.get(environment.apiUrl + 'screening/photos/thumbnail', { params: { url }, responseType: 'blob' });
    }

    /** Photo retenue pour cette revue. */
    getPhoto(matchId: number): Observable<Blob> {
        return this.http.get(`${this.apiUrl}/${matchId}/photo`, { responseType: 'blob' });
    }

    retainPhoto(matchId: number, imageUrl: string, pageUrl: string): Observable<ScreeningMatchDTO> {
        return this.http.post<ScreeningMatchDTO>(`${this.apiUrl}/${matchId}/photo`, { imageUrl, pageUrl });
    }

    removePhoto(matchId: number): Observable<ScreeningMatchDTO> {
        return this.http.delete<ScreeningMatchDTO>(`${this.apiUrl}/${matchId}/photo`);
    }

    /** Correspondances du client qui attendent une décision (la plus récente par fiche), du score le plus haut au plus bas. */
    getPendingByClientId(clientId: string | number): Observable<ScreeningMatchDTO[]> {
        return this.http.get<ScreeningMatchDTO[]>(`${this.apiUrl}/pending/by-client/${clientId}`);
    }

    triggerClientScreening(): Observable<void> {
        return this.http.post<void>(`${this.apiUrl}/execution/trigger-clients`, null);
    }

    triggerUboScreening(): Observable<void> {
        return this.http.post<void>(`${this.apiUrl}/execution/trigger-ubos`, null);
    }

}
