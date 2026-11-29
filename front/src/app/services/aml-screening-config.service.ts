import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/** Configuration en vigueur du filtrage sanctions et PEP (le secret n'est jamais renvoyé). */
export interface AmlScreeningConfig {
  serviceUrl: string;
  tokenUrl: string;
  clientId: string;
  secretConfigured: boolean;
  dataset: string;
  suspectThreshold: number;
  timeoutMs: number;
  savedInDatabase: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
}

/** Saisie de l'écran ; clientSecret vide = garder le secret actuel. */
export interface AmlScreeningConfigUpdate {
  serviceUrl: string;
  tokenUrl: string;
  clientId: string;
  clientSecret: string;
  dataset: string;
  suspectThreshold: number;
  timeoutMs: number;
}

export interface AmlScreeningTestStep {
  label: string;
  ok: boolean;
  message: string;
}

export interface AmlScreeningTestResult {
  ok: boolean;
  steps: AmlScreeningTestStep[];
}

/** Administration > Filtrage sanctions et PEP (AmlScreeningConfigController côté Java, administrateurs). */
@Injectable({ providedIn: 'root' })
export class AmlScreeningConfigService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}admin/aml-screening`;

  get(): Observable<AmlScreeningConfig> {
    return this.http.get<AmlScreeningConfig>(this.baseUrl);
  }

  save(update: AmlScreeningConfigUpdate): Observable<AmlScreeningConfig> {
    return this.http.put<AmlScreeningConfig>(this.baseUrl, update);
  }

  /** Teste les valeurs saisies, sans les enregistrer. */
  test(update: AmlScreeningConfigUpdate): Observable<AmlScreeningTestResult> {
    return this.http.post<AmlScreeningTestResult>(`${this.baseUrl}/test`, update);
  }
}
