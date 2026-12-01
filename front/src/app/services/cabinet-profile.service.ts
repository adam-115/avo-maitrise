import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { CabinetProfile } from '../appTypes';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class CabinetProfileService {
  private apiUrl = environment.apiUrl + 'cabinet-profile';
  private http = inject(HttpClient);
  private profileSubject = new BehaviorSubject<CabinetProfile | null>(null);

  /** Flux réactif partagé (ex. sidebar Home) mis à jour dès qu'on charge ou sauvegarde le profil. */
  readonly profile$ = this.profileSubject.asObservable();

  getProfile(): Observable<CabinetProfile> {
    return this.http.get<CabinetProfile>(this.apiUrl).pipe(
      tap((profile) => this.profileSubject.next(profile))
    );
  }

  updateProfile(profile: CabinetProfile): Observable<CabinetProfile> {
    return this.http.put<CabinetProfile>(this.apiUrl, profile).pipe(
      tap((updated) => this.profileSubject.next(updated))
    );
  }
}
