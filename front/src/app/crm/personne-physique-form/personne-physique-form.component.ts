import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ClientStatus, ClientTypeEnum, ContactPoint, Document, SecteurActivite } from '../../appTypes';
import { DocumentDialog } from '../../document/document-dialog/document-dialog';
import { AlertService } from '../../services/alert-service';
import { IdentityCardExtractResponse, PersonnePhysiqueService } from '../../services/personne-physique.service';
import { NavigationService } from '../../services/navigation-service';
import { SecteurActiviteService } from '../../services/secteur-activite-service';
import { PaginatedResponse } from '../../services/genericService/abstract-crud.service';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
    selector: 'app-personne-physique-form',
    standalone: true,
    imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterLink, DocumentDialog, TranslatePipe],
    templateUrl: './personne-physique-form.component.html',
    styleUrls: ['./personne-physique-form.component.css']
})
export class PersonnePhysiqueFormComponent implements OnInit {
    private fb = inject(FormBuilder);
    private service = inject(PersonnePhysiqueService);
    private secteurService = inject(SecteurActiviteService);
    private router = inject(Router);
    private alertService = inject(AlertService);
    private route = inject(ActivatedRoute);
    private navigationService = inject(NavigationService);

    isEditMode = false;
    isSubmitting = false;
    validationSummary: string | null = null;
    clientForm: FormGroup;
    secteurs: SecteurActivite[] = [];
    documents: Document[] = [];
    showAddDocumentDialog = false;

    // Upload & Extraction automatique CIN / Passeport (OCR-MRZ)
    isExtractingCin = false;
    isDraggingCin = false;
    attachCinToKycDocs = true;
    cinFileName: string | null = null;
    pendingCinFile: File | null = null;
    cinExtractResult: IdentityCardExtractResponse | null = null;
    cinExtractError: string | null = null;
    autoFilledFields = new Set<string>();

    get contacts(): FormArray {
        return this.clientForm.get('contacts') as FormArray;
    }

    constructor() {
        this.clientForm = this.fb.group({
            id: [null],
            type: [ClientTypeEnum.PERSONNE],
            email: ['', [Validators.required, Validators.email]],
            telephone: ['', Validators.required],
            adresse: [''],
            pays: ['', Validators.required],
            secteurActivite: ['', Validators.required],
            nom: ['', Validators.required],
            prenom: ['', Validators.required],
            nationalite: [''],
            cin: [''],
            dateNaissance: [''],
            contacts: this.fb.array([])
        });
    }

    ngOnInit(): void {
        this.loadSecteurs();
        this.route.params.subscribe(params => {
            const id = params['id'];
            if (id) {
                this.isEditMode = true;
                this.loadClient(id);
            }
        });
    }

    private loadClient(id: string) {
        this.service.findById(id).subscribe(client => {
            this.clientForm.patchValue(client);
            if (client.documents) this.documents = client.documents;
            if (client.contacts) {
                this.contacts.clear();
                client.contacts.forEach((contact: ContactPoint) => this.contacts.push(this.createContactGroup(contact)));
            }
        });
    }

    private loadSecteurs(): void {
        this.secteurService.getAll().subscribe((data: PaginatedResponse<SecteurActivite>) => {
            this.secteurs = data.content.filter(s => s.actif);
        });
    }

    createContactGroup(data?: ContactPoint): FormGroup {
        return this.fb.group({
            id: [data?.id || null],
            nom: [data?.nom || '', Validators.required],
            prenom: [data?.prenom || '', Validators.required],
            email: [data?.email || '', [Validators.required, Validators.email]],
            telephone: [data?.telephone || '', Validators.required],
            occupation: [data?.occupation || '', Validators.required],
            adresse: [data?.adresse || '']
        });
    }

    addContact(): void {
        this.contacts.push(this.createContactGroup());
    }

    removeContact(index: number): void {
        this.contacts.removeAt(index);
    }

    openAddDocumentDialog() { this.showAddDocumentDialog = true; }
    closeAddDocumentDialog() { this.showAddDocumentDialog = false; }

    onAddDocument(doc: Document) {
        this.documents.push(doc);
        this.closeAddDocumentDialog();
    }

    deleteDocumentAt(index: number) {
        this.documents.splice(index, 1);
    }

    onCinDragOver(event: DragEvent): void {
        event.preventDefault();
        event.stopPropagation();
        this.isDraggingCin = true;
    }

    onCinDragLeave(event: DragEvent): void {
        event.preventDefault();
        event.stopPropagation();
        this.isDraggingCin = false;
    }

    onCinDrop(event: DragEvent): void {
        event.preventDefault();
        event.stopPropagation();
        this.isDraggingCin = false;
        const file = event.dataTransfer?.files?.[0];
        if (file) {
            this.processCinFile(file);
        }
    }

    onCinFileSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        if (file) {
            this.processCinFile(file);
        }
        input.value = '';
    }

    async processCinFile(originalFile: File): Promise<void> {
        const isImage = originalFile.type.startsWith('image/');
        const isPdf = originalFile.type === 'application/pdf' || originalFile.name.toLowerCase().endsWith('.pdf');
        if (!isImage && !isPdf) {
            this.cinExtractError = 'Format non supporté. Veuillez sélectionner une image (JPG, PNG, WebP) ou un PDF.';
            this.cinExtractResult = null;
            return;
        }

        this.isExtractingCin = true;
        this.cinFileName = originalFile.name;
        this.pendingCinFile = null;
        this.cinExtractError = null;
        this.cinExtractResult = null;
        this.autoFilledFields.clear();

        try {
            const fileToSend = isImage ? await this.resizeImageForOcr(originalFile, 1600) : originalFile;
            this.service.extractCin(fileToSend).subscribe({
                next: (res) => {
                    this.isExtractingCin = false;
                    this.cinExtractResult = res;
                    if (res.success) {
                        this.applyExtractedCin(res);
                        this.pendingCinFile = originalFile;
                        this.alertService.success('Données CIN extraites automatiquement');
                    } else {
                        this.cinExtractError = res.message || 'Impossible de lire cette pièce d\'identité.';
                    }
                },
                error: () => {
                    this.isExtractingCin = false;
                    this.cinExtractError = 'Erreur lors de la communication avec le service d\'extraction CIN.';
                }
            });
        } catch {
            this.isExtractingCin = false;
            this.cinExtractError = 'Impossible de préparer le fichier pour l\'extraction.';
        }
    }

    private applyExtractedCin(res: IdentityCardExtractResponse): void {
        const patch: Record<string, string> = {};
        if (res.nom) {
            patch['nom'] = res.nom;
            this.autoFilledFields.add('nom');
        }
        if (res.prenom) {
            patch['prenom'] = res.prenom;
            this.autoFilledFields.add('prenom');
        }
        if (res.nationalite) {
            patch['nationalite'] = res.nationalite;
            this.autoFilledFields.add('nationalite');
        }
        if (res.numeroDocument) {
            patch['cin'] = res.numeroDocument;
            this.autoFilledFields.add('cin');
        }
        if (res.dateNaissance) {
            patch['dateNaissance'] = res.dateNaissance;
            this.autoFilledFields.add('dateNaissance');
        }
        if (res.pays) {
            patch['pays'] = res.pays;
            this.autoFilledFields.add('pays');
        }

        this.clientForm.patchValue(patch);
        Object.keys(patch).forEach(key => this.clientForm.get(key)?.markAsDirty());
    }

    private resizeImageForOcr(file: File, maxWidth: number): Promise<File> {
        return new Promise((resolve) => {
            const img = new Image();
            const objectUrl = URL.createObjectURL(file);
            img.onload = () => {
                URL.revokeObjectURL(objectUrl);
                if (img.width <= maxWidth) {
                    resolve(file);
                    return;
                }
                const ratio = maxWidth / img.width;
                const canvas = document.createElement('canvas');
                canvas.width = maxWidth;
                canvas.height = Math.round(img.height * ratio);
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    resolve(file);
                    return;
                }
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                canvas.toBlob(
                    (blob) => {
                        if (!blob) {
                            resolve(file);
                            return;
                        }
                        const resizedName = file.name.replace(/\.[^.]+$/, '') + '.jpg';
                        resolve(new File([blob], resizedName, { type: 'image/jpeg' }));
                    },
                    'image/jpeg',
                    0.88
                );
            };
            img.onerror = () => {
                URL.revokeObjectURL(objectUrl);
                resolve(file);
            };
            img.src = objectUrl;
        });
    }

    isAutoFilled(fieldName: string): boolean {
        return this.autoFilledFields.has(fieldName);
    }

    private getInvalidFieldLabels(): string[] {
        const labels: Record<string, string> = {
            nom: 'Nom',
            prenom: 'Prénom',
            email: this.clientForm.get('email')?.errors?.['email'] ? 'Email (format invalide)' : 'Email',
            telephone: 'Téléphone',
            pays: 'Pays',
            secteurActivite: 'Secteur d\'activité'
        };
        return Object.keys(labels)
            .filter(key => this.clientForm.get(key)?.invalid)
            .map(key => labels[key]);
    }

    async onSubmit(): Promise<void> {
        this.validationSummary = null;
        if (this.clientForm.invalid) {
            this.clientForm.markAllAsTouched();
            const missing = this.getInvalidFieldLabels();
            this.validationSummary = missing.length > 0
                ? `Champs obligatoires ou invalides : ${missing.join(', ')}.`
                : 'Veuillez vérifier les champs obligatoires du formulaire.';
            this.alertService.displayMessage('Formulaire incomplet', this.validationSummary, 'warning');
            setTimeout(() => {
                const firstInvalid = document.querySelector('form .ng-invalid[formControlName]') as HTMLElement | null;
                firstInvalid?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                firstInvalid?.focus();
            });
            return;
        }

        if (this.isEditMode) {
            const confirmed = await this.alertService.confirmMessage(
                'Modifier le client',
                'Êtes-vous sûr de vouloir enregistrer les modifications apportées à ce client ?',
                'warning'
            );
            if (!confirmed) {
                return;
            }
        }

        this.isSubmitting = true;
        const formValue = this.clientForm.getRawValue();
        formValue.clientStatus = ClientStatus.AML_REQUIRED;

        const docsToSave: Document[] = [...this.documents];
        if (this.attachCinToKycDocs && this.pendingCinFile) {
            const cinFile = this.pendingCinFile;
            const alreadyInList = docsToSave.some(
                d => (d.nomFichier === cinFile.name || d.name === cinFile.name) && d.tags?.includes('CIN')
            );
            if (!alreadyInList) {
                docsToSave.push({
                    title: 'Pièce d\'identité (CIN)',
                    name: cinFile.name,
                    nomFichier: cinFile.name,
                    typeDocument: 'CLIENT',
                    tags: 'CIN, KYC',
                    file: cinFile
                });
            }
        }

        const uploadPromises = docsToSave.map(async (doc) => {
            const payload: Document = { ...doc };
            if (doc.file && !payload.fileData) {
                payload.fileData = await this.fileToBase64(doc.file);
            }
            if (!payload.nomFichier) payload.nomFichier = payload.name || doc.file?.name;
            if (!payload.typeDocument) payload.typeDocument = 'CLIENT';
            delete payload.file;
            return payload;
        });

        Promise.all(uploadPromises).then((preparedDocs) => {
            formValue.documents = preparedDocs;
            const request$ = this.isEditMode ? this.service.update(formValue) : this.service.create(formValue);

            request$.subscribe({
                next: (client: any) => {
                    this.isSubmitting = false;
                    this.alertService.success(this.isEditMode ? 'Client modifié' : 'Client créé');
                    this.navigationService.navigateToClientDetails(String(client.id));
                },
                error: (err: any) => {
                    console.error(err);
                    this.isSubmitting = false;
                    this.alertService.displayMessage('Erreur', 'Opération échouée', 'error');
                }
            });
        }).catch(() => {
            this.isSubmitting = false;
            this.alertService.displayMessage('Erreur', 'Impossible de traiter les documents joints', 'error');
        });
    }

    private fileToBase64(file: File): Promise<string> {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => {
                const base64String = reader.result as string;
                resolve(base64String.split(',')[1]);
            };
            reader.onerror = error => reject(error);
        });
    }

    cancel(): void {
        this.router.navigate(['/home/crm']);
    }

    isFieldInvalid(fieldName: string): boolean {
        const control = this.clientForm.get(fieldName);
        return !!(control && control.invalid && control.touched);
    }
}
