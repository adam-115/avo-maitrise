import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  AmlScreeningConfig, AmlScreeningConfigService, AmlScreeningConfigUpdate, AmlScreeningTestResult,
} from '../../services/aml-screening-config.service';

/**
 * Administration > Filtrage sanctions et PEP : connexion au service de filtrage (adresse, jeton Keycloak,
 * client et secret, liste interrogée), seuil « suspect », et test de connexion. Appliqué à chaud.
 * Le secret n'est jamais affiché : champ vide = garder le secret actuel.
 */
@Component({
  selector: 'app-aml-screening-config',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './aml-screening-config.component.html',
})
export class AmlScreeningConfigComponent implements OnInit {
  private service = inject(AmlScreeningConfigService);
  private router = inject(Router);

  isLoading = signal(true);
  isSaving = signal(false);
  isTesting = signal(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);
  testResult = signal<AmlScreeningTestResult | null>(null);

  current?: AmlScreeningConfig;
  form: AmlScreeningConfigUpdate = {
    serviceUrl: '', tokenUrl: '', clientId: '', clientSecret: '', dataset: 'default', suspectThreshold: 0.5, timeoutMs: 30000,
  };
  /** Saisie en pourcentage et en secondes, plus lisibles qu'un score de 0 à 1 et des millisecondes. */
  suspectPercent = 50;
  timeoutSeconds = 30;
  showSecret = false;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.service.get().subscribe({
      next: cfg => {
        this.apply(cfg);
        this.isLoading.set(false);
      },
      error: err => {
        this.isLoading.set(false);
        this.errorMessage.set(err?.error?.message || 'Impossible de charger la configuration du filtrage.');
      },
    });
  }

  private apply(cfg: AmlScreeningConfig): void {
    this.current = cfg;
    this.form = {
      serviceUrl: cfg.serviceUrl || '',
      tokenUrl: cfg.tokenUrl || '',
      clientId: cfg.clientId || '',
      clientSecret: '',
      dataset: cfg.dataset || 'default',
      suspectThreshold: cfg.suspectThreshold,
      timeoutMs: cfg.timeoutMs,
    };
    this.suspectPercent = Math.round(cfg.suspectThreshold * 100);
    this.timeoutSeconds = Math.round(cfg.timeoutMs / 1000);
  }

  private payload(): AmlScreeningConfigUpdate {
    return {
      ...this.form,
      serviceUrl: this.form.serviceUrl.trim(),
      tokenUrl: this.form.tokenUrl.trim(),
      clientId: this.form.clientId.trim(),
      dataset: this.form.dataset.trim(),
      suspectThreshold: Number(this.suspectPercent) / 100,
      timeoutMs: Number(this.timeoutSeconds) * 1000,
    };
  }

  test(): void {
    this.isTesting.set(true);
    this.testResult.set(null);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.service.test(this.payload()).subscribe({
      next: result => {
        this.testResult.set(result);
        this.isTesting.set(false);
      },
      error: err => {
        this.isTesting.set(false);
        this.errorMessage.set(err?.error?.message || 'Le test de connexion n\'a pas pu être lancé.');
      },
    });
  }

  save(): void {
    this.isSaving.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.service.save(this.payload()).subscribe({
      next: cfg => {
        this.apply(cfg);
        this.isSaving.set(false);
        this.successMessage.set('Configuration enregistrée. Elle s\'applique dès la prochaine vérification, sans redémarrage.');
      },
      error: err => {
        this.isSaving.set(false);
        this.errorMessage.set(err?.error?.message || 'Erreur lors de l\'enregistrement de la configuration.');
      },
    });
  }

  goBack(): void {
    this.router.navigate(['/home/administration']);
  }
}
