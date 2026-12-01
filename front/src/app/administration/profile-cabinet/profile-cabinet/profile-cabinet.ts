import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { CabinetProfileService } from '../../../services/cabinet-profile.service';
import { AlertService } from '../../../services/alert-service';
import { NavigationService } from '../../../services/navigation-service';
import { CabinetBillingRecipient, CabinetProfile } from '../../../appTypes';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-profile-cabinet',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, TranslatePipe],
  templateUrl: './profile-cabinet.html',
  styleUrl: './profile-cabinet.css'
})
export class ProfileCabinet implements OnInit {
  profileForm!: FormGroup;
  private fb = inject(FormBuilder);
  private profileService = inject(CabinetProfileService);
  private alertService = inject(AlertService);
  private router = inject(Router);
  
  isLoading = true;
  isSaving = false;
  removeLogoRequested = false;

  // Barreaux / Bâtonniers & Tiers payeurs du cabinet (OneToMany)
  billingRecipients: CabinetBillingRecipient[] = [];
  showRecipientModal = false;
  editingRecipientIndex: number | null = null;
  recipientDraft: CabinetBillingRecipient = this.createEmptyRecipient();

  private createEmptyRecipient(): CabinetBillingRecipient {
    return {
      label: '',
      region: '',
      category: 'BATONNIER',
      recipientName: "À Monsieur le Bâtonnier\nDe l'Ordre des Avocats\nMe ",
      recipientAddress: '',
      isDefault: false,
      actif: true
    };
  }

  ngOnInit(): void {
    this.profileForm = this.fb.group({
      id: [null],
      name: ['', [Validators.required, Validators.minLength(2)]],
      badge: ['', [Validators.maxLength(100)]],
      siret: [''],
      vatNumber: [''],
      website: [''],
      email: ['', [Validators.email]],
      phone: [''],
      address: [''],
      city: [''],
      postalCode: [''],
      country: [''],
      currency: ['EUR', Validators.required],
      tvaRate: [20, [Validators.required, Validators.min(0), Validators.max(100)]],
      iban: [''],
      bic: [''],
      logo: [null],
      logoContentType: [null],
      batonnierName: [''],
      batonnierAddress: ['']
    });

    this.loadProfile();
  }

  navigateBackToAdmin(): void {
    this.router.navigate([NavigationService.HOME, NavigationService.ADMINSTRATION]);
  }

  loadProfile(): void {
    this.isLoading = true;
    this.profileService.getProfile().subscribe({
      next: (profile) => {
        if (profile) {
          this.profileForm.patchValue({
            ...profile,
            currency: profile.currency || 'EUR',
            tvaRate: profile.tvaRate ?? 20
          });
          this.billingRecipients = (profile.billingRecipients || []).map(r => ({ ...r }));
        }
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Erreur lors du chargement du profil', err);
        this.alertService.displayMessage('Erreur', 'Impossible de charger le profil', 'error');
        this.isLoading = false;
      }
    });
  }

  get hasLogo(): boolean {
    return !!this.profileForm.get('logo')?.value;
  }

  get firmName(): string {
    return this.profileForm.get('name')?.value || 'Mon Cabinet';
  }

  get locationSummary(): string {
    const city = this.profileForm.get('city')?.value;
    const country = this.profileForm.get('country')?.value;
    if (city && country) return `${city}, ${country}`;
    if (city) return city;
    if (country) return country;
    return 'Non configuré';
  }

  get currencyAndVatSummary(): string {
    const curr = this.profileForm.get('currency')?.value || 'EUR';
    const vat = this.profileForm.get('tvaRate')?.value ?? 20;
    return `${curr} • TVA ${vat}%`;
  }

  saveProfile(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      const missingFields = this.getInvalidFieldLabels();
      const detail = missingFields.length > 0
        ? `Champs obligatoires ou invalides : ${missingFields.join(', ')}.`
        : 'Veuillez vérifier les champs obligatoires du profil.';
      this.alertService.displayMessage('Formulaire incomplet', detail, 'warning');
      setTimeout(() => {
        const firstInvalid = document.querySelector('form .ng-invalid[formControlName]') as HTMLElement | null;
        firstInvalid?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        firstInvalid?.focus();
      });
      return;
    }

    this.alertService.confirmMessage(
      'Sauvegarder le profil',
      'Voulez-vous vraiment enregistrer les modifications apportées au profil du cabinet ?',
      'question'
    ).then((confirmed) => {
      if (confirmed) {
        this.isSaving = true;
        const profileData: CabinetProfile = {
          ...this.profileForm.value,
          removeLogo: this.removeLogoRequested,
          billingRecipients: this.billingRecipients
        };
        this.profileService.updateProfile(profileData).subscribe({
          next: (updatedProfile) => {
            this.removeLogoRequested = false;
            this.profileForm.patchValue({
              ...updatedProfile,
              logo: updatedProfile?.logo ?? null,
              logoContentType: updatedProfile?.logoContentType ?? null
            });
            this.billingRecipients = (updatedProfile?.billingRecipients || []).map(r => ({ ...r }));
            this.alertService.success('Profil du cabinet et identité visuelle mis à jour avec succès.');
            this.isSaving = false;
          },
          error: (err) => {
            console.error('Erreur lors de la sauvegarde du profil', err);
            this.alertService.displayMessage('Erreur', 'Impossible de sauvegarder le profil', 'error');
            this.isSaving = false;
          }
        });
      }
    });
  }

  private getInvalidFieldLabels(): string[] {
    const labels: Record<string, string> = {
      name: 'Nom du cabinet (obligatoire)',
      email: 'Email de contact (format invalide)',
      currency: 'Devise par défaut (obligatoire)',
      tvaRate: 'Taux de TVA (obligatoire, 0 à 100 %)'
    };
    return Object.keys(this.profileForm.controls)
      .filter((key) => this.profileForm.get(key)?.invalid)
      .map((key) => labels[key] || key);
  }

  get logoPreview(): string | null {
    const logo = this.profileForm.get('logo')?.value;
    const contentType = this.profileForm.get('logoContentType')?.value;
    if (logo && contentType) {
      return `data:${contentType};base64,${logo}`;
    }
    return null;
  }

  onLogoSelected(event: any): void {
    const file: File | undefined = event.target?.files?.[0];
    if (!file) return;

    this.removeLogoRequested = false;

    if (file.type === 'image/svg+xml') {
      const reader = new FileReader();
      reader.onload = (e: any) => {
        const result = e.target.result as string;
        const base64 = result.substring(result.indexOf('base64,') + 7);
        this.profileForm.patchValue({
          logo: base64,
          logoContentType: file.type
        });
        this.profileForm.markAsDirty();
      };
      reader.readAsDataURL(file);
    } else {
      this.resizeLogoImage(file, 400).then(({ base64, contentType }) => {
        this.profileForm.patchValue({
          logo: base64,
          logoContentType: contentType
        });
        this.profileForm.markAsDirty();
      });
    }

    if (event.target) {
      event.target.value = '';
    }
  }

  private resizeLogoImage(file: File, maxSize: number): Promise<{ base64: string; contentType: string }> {
    return new Promise((resolve) => {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        let targetW = img.width;
        let targetH = img.height;
        if (targetW > maxSize || targetH > maxSize) {
          const ratio = Math.min(maxSize / targetW, maxSize / targetH);
          targetW = Math.max(1, Math.round(targetW * ratio));
          targetH = Math.max(1, Math.round(targetH * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          this.readRawBase64(file).then(resolve);
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const isJpeg = file.type === 'image/jpeg' || file.type === 'image/jpg';
        const outType = isJpeg ? 'image/jpeg' : 'image/png';
        const dataUrl = isJpeg ? canvas.toDataURL(outType, 0.9) : canvas.toDataURL(outType);
        const base64 = dataUrl.substring(dataUrl.indexOf('base64,') + 7);
        resolve({ base64, contentType: outType });
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        this.readRawBase64(file).then(resolve);
      };
      img.src = objectUrl;
    });
  }

  private readRawBase64(file: File): Promise<{ base64: string; contentType: string }> {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e: any) => {
        const result = e.target.result as string;
        resolve({
          base64: result.substring(result.indexOf('base64,') + 7),
          contentType: file.type || 'image/png'
        });
      };
      reader.readAsDataURL(file);
    });
  }

  removeLogo(): void {
    this.removeLogoRequested = true;
    this.profileForm.patchValue({
      logo: null,
      logoContentType: null
    });
    this.profileForm.markAsDirty();
  }

  openAddRecipientModal(): void {
    this.editingRecipientIndex = null;
    this.recipientDraft = this.createEmptyRecipient();
    if (this.billingRecipients.length === 0) {
      this.recipientDraft.isDefault = true;
    }
    this.showRecipientModal = true;
  }

  openEditRecipientModal(index: number): void {
    const existing = this.billingRecipients[index];
    if (!existing) return;
    this.editingRecipientIndex = index;
    this.recipientDraft = { ...existing };
    this.showRecipientModal = true;
  }

  closeRecipientModal(): void {
    this.showRecipientModal = false;
    this.editingRecipientIndex = null;
  }

  saveRecipientDraft(): void {
    if (!this.recipientDraft.label?.trim() || !this.recipientDraft.recipientName?.trim()) {
      this.alertService.displayMessage('Champs requis', 'Le libellé et le nom du destinataire sont obligatoires.', 'warning');
      return;
    }
    const cleaned: CabinetBillingRecipient = {
      ...this.recipientDraft,
      label: this.recipientDraft.label.trim(),
      region: this.recipientDraft.region?.trim() || '',
      category: this.recipientDraft.category || 'BATONNIER',
      recipientName: this.recipientDraft.recipientName.trim(),
      recipientAddress: this.recipientDraft.recipientAddress?.trim() || '',
      isDefault: !!this.recipientDraft.isDefault,
      actif: this.recipientDraft.actif !== false
    };

    if (cleaned.isDefault) {
      this.billingRecipients.forEach(r => (r.isDefault = false));
    }

    if (this.editingRecipientIndex !== null) {
      this.billingRecipients[this.editingRecipientIndex] = cleaned;
    } else {
      this.billingRecipients.push(cleaned);
    }

    this.profileForm.markAsDirty();
    this.closeRecipientModal();
  }

  setDefaultRecipient(index: number): void {
    this.billingRecipients.forEach((r, i) => (r.isDefault = i === index));
    this.profileForm.markAsDirty();
  }

  deleteRecipient(index: number): void {
    this.billingRecipients.splice(index, 1);
    this.profileForm.markAsDirty();
  }

  getRecipientCategoryLabel(cat?: string): string {
    switch (cat) {
      case 'BATONNIER': return 'Bâtonnier / AJ';
      case 'ASSURANCE': return 'Assurance PJ';
      default: return 'Tiers payeur';
    }
  }
}
