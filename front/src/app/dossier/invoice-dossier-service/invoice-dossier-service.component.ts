import { Component, Input, OnInit, OnChanges, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { InvoiceDossierServiceService } from '../../services/invoice-dossier-service.service';
import { InvoiceTypeOfServiceService } from '../../services/invoice-type-of-service.service';
import { InvoiceDossierService, InvoiceTypeOfService, User, InvoiceTimeEntry, InvoiceDossierServiceStatusEnum } from '../../appTypes';
import { AlertService } from '../../services/alert-service';
import { UserService } from '../../services/user.service';
import { KeycloakService } from '../../services/keycloak.service';
import { UserSelectionDialog } from '../user-selection-dialog/user-selection-dialog';
import { GenerateInvoiceDialog } from '../generate-invoice-dialog/generate-invoice-dialog';
import { InvoiceService } from '../../features/billing/services/invoice.service';
import { PrestationAiAuditService, PrestationAuditResult, PrestationProposal } from '../../services/prestation-ai-audit.service';
import { AiStatusService } from '../../services/ai-status.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-invoice-dossier-service',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, RouterModule, UserSelectionDialog, GenerateInvoiceDialog, TranslatePipe],
  templateUrl: './invoice-dossier-service.component.html',
  styleUrls: []
})
export class InvoiceDossierServiceComponent implements OnInit, OnChanges {
  @Input() dossierId!: string | number;

  prestations: InvoiceDossierService[] = [];
  typesOfService: InvoiceTypeOfService[] = [];
  users: User[] = [];

  createStatusOptions = [
    InvoiceDossierServiceStatusEnum.A_FACTURE,
    InvoiceDossierServiceStatusEnum.PAS_PRISE_EN_CHARGE
  ];

  editStatusOptions = [
    InvoiceDossierServiceStatusEnum.A_FACTURE,
    InvoiceDossierServiceStatusEnum.PAS_PRISE_EN_CHARGE,
    InvoiceDossierServiceStatusEnum.ANNULEE
  ];

  get currentStatusOptions(): InvoiceDossierServiceStatusEnum[] {
    return this.editingPrestationId ? this.editStatusOptions : this.createStatusOptions;
  }

  currentUser: User | null = null;
  selectedDoneByUser: User | null = null;

  showModal = false;
  showUserSelectionDialog = false;
  showGenerateInvoiceModal = false;
  generatedTimeEntries: InvoiceTimeEntry[] = [];
  editingPrestationId: number | null = null;
  prestationForm: FormGroup;

  // Recherche dans le sélecteur de type de prestation
  serviceTypeSearch = '';
  isServiceTypeDropdownOpen = false;
  showInvoiceDisplayOptions = false;
  private lastAutoFilledInfo: string | null = null;

  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private prestationService = inject(InvoiceDossierServiceService);
  private typeOfService = inject(InvoiceTypeOfServiceService);
  private fb = inject(FormBuilder);
  private alertService = inject(AlertService);
  private userService = inject(UserService);
  private keycloakService = inject(KeycloakService);
  private invoiceService = inject(InvoiceService);
  private aiAuditService = inject(PrestationAiAuditService);
  public aiStatusService = inject(AiStatusService);
  private translate = inject(TranslateService);

  // Audit IA des prestations oubliées
  isAuditingAi = false;
  showAiPanel = false;
  aiAuditResult: PrestationAuditResult | null = null;
  aiProposals: PrestationProposal[] = [];
  processingSourceKey: string | null = null;
  isAcceptingAll = false;

  constructor() {
    this.prestationForm = this.fb.group({
      serviceDate: [this.getTodayDateString(), Validators.required],
      info: ['', Validators.required],
      nbrOfMinutes: [5, [Validators.required, Validators.min(5)]],
      invoiceTypeOfServiceId: [null, Validators.required],
      status: [InvoiceDossierServiceStatusEnum.A_FACTURE, Validators.required],
      invoiceTitle: [''],
      invoiceDescription: [''],
      showDescriptionOnInvoice: [true],
      showDurationOnInvoice: [true],
      showCodeOnInvoice: [true],
      invoiceDate: [''],
      showDateOnInvoice: [true]
    });
  }

  getTodayDateString(): string {
    const today = new Date();
    return today.toISOString().split('T')[0];
  }

  isStatusLocked(status?: InvoiceDossierServiceStatusEnum): boolean {
    return status === InvoiceDossierServiceStatusEnum.FACTUREE || status === InvoiceDossierServiceStatusEnum.EN_COURS_DE_FACTURATION;
  }

  getStatusBadgeClass(status?: InvoiceDossierServiceStatusEnum): string {
    switch (status) {
      case InvoiceDossierServiceStatusEnum.A_FACTURE:
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case InvoiceDossierServiceStatusEnum.EN_COURS_DE_FACTURATION:
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case InvoiceDossierServiceStatusEnum.FACTUREE:
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case InvoiceDossierServiceStatusEnum.ANNULEE:
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case InvoiceDossierServiceStatusEnum.PAS_PRISE_EN_CHARGE:
        return 'bg-slate-100 text-slate-600 border-slate-300';
      default:
        return 'bg-slate-50 text-slate-600 border-slate-200';
    }
  }

  getStatusI18nKey(status?: InvoiceDossierServiceStatusEnum): string {
    if (!status) return '-';
    return `PRESTATIONS.STATUS_${status}`;
  }

  ngOnInit(): void {
    if (!this.dossierId) {
      const idFromRoute = this.route.snapshot.paramMap.get('id') || this.route.parent?.snapshot.paramMap.get('id');
      if (idFromRoute) {
        this.dossierId = idFromRoute;
      }
    }
    this.loadPrestations();
    this.loadTypesOfService();
    this.loadUsers();

    this.route.queryParams.subscribe(params => {
      if (params['openAdd'] === 'true' || params['action'] === 'new') {
        setTimeout(() => this.openAddModal(), 300);
      }
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['dossierId'] && !changes['dossierId'].isFirstChange()) {
      this.loadPrestations();
    }
  }

  loadUsers(): void {
    this.userService.findAll(0, 500).subscribe({
      next: (res: any) => {
        this.users = res.content || res || [];
        const username = this.keycloakService.getUsername();
        if (username) {
          this.currentUser = this.users.find(u => u.username === username || u.email === username) || null;
          if (!this.selectedDoneByUser && this.currentUser) {
            this.selectedDoneByUser = this.currentUser;
          }
        }
      },
      error: (err) => console.error(err)
    });
  }



  loadPrestations(): void {
    if (!this.dossierId) return;

    this.prestationService['http'].get<any>(`${this.prestationService['apiUrl']}/search?dossier.id=${this.dossierId}&size=1000&sort=serviceDate,desc&sort=id,desc`).subscribe({
      next: (res) => {
        this.prestations = res.content || [];
      },
      error: (err) => console.error(err)
    });
  }

  loadTypesOfService(): void {
    this.typeOfService.findAll(0, 500).subscribe({
      next: (res: any) => {
        this.typesOfService = res.content || [];
      },
      error: (err) => console.error(err)
    });
  }

  openAddModal(): void {
    this.editingPrestationId = null;
    this.prestationForm.reset({
      serviceDate: this.getTodayDateString(),
      nbrOfMinutes: 5,
      status: InvoiceDossierServiceStatusEnum.A_FACTURE,
      invoiceTitle: '',
      invoiceDescription: '',
      showDescriptionOnInvoice: true,
      showDurationOnInvoice: true,
      showCodeOnInvoice: true,
      invoiceDate: '',
      showDateOnInvoice: true
    });
    this.serviceTypeSearch = '';
    this.isServiceTypeDropdownOpen = false;
    this.showInvoiceDisplayOptions = false;
    this.lastAutoFilledInfo = null;
    this.selectedDoneByUser = this.currentUser;
    this.showModal = true;
  }

  canEditPrestation(prestation: InvoiceDossierService): boolean {
    const code = prestation.status;
    return code !== InvoiceDossierServiceStatusEnum.FACTUREE && code !== InvoiceDossierServiceStatusEnum.EN_COURS_DE_FACTURATION;
  }

  openEditModal(prestation: InvoiceDossierService): void {
    if (!this.canEditPrestation(prestation)) {
      this.alertService.displayMessage('Action non autorisée', 'Impossible de modifier une prestation déjà facturée ou en cours de facturation.', 'warning');
      return;
    }

    let sDate = this.getTodayDateString();
    if (prestation.serviceDate) {
      sDate = typeof prestation.serviceDate === 'string'
        ? prestation.serviceDate.substring(0, 10)
        : new Date(prestation.serviceDate).toISOString().split('T')[0];
    } else if (prestation.creationDate) {
      sDate = typeof prestation.creationDate === 'string'
        ? (prestation.creationDate as string).substring(0, 10)
        : new Date(prestation.creationDate).toISOString().split('T')[0];
    }

    this.editingPrestationId = prestation.id || null;
    this.prestationForm.patchValue({
      serviceDate: sDate,
      info: prestation.info,
      nbrOfMinutes: prestation.nbrOfMinutes,
      invoiceTypeOfServiceId: prestation.invoiceTypeOfService?.id,
      status: prestation.status || InvoiceDossierServiceStatusEnum.A_FACTURE,
      invoiceTitle: prestation.invoiceTitle || '',
      invoiceDescription: prestation.invoiceDescription || '',
      showDescriptionOnInvoice: prestation.showDescriptionOnInvoice !== false,
      showDurationOnInvoice: prestation.showDurationOnInvoice !== false,
      showCodeOnInvoice: prestation.showCodeOnInvoice !== false,
      invoiceDate: prestation.invoiceDate ? String(prestation.invoiceDate).substring(0, 10) : '',
      showDateOnInvoice: prestation.showDateOnInvoice !== false
    });
    const hasCustomDisplay = !!(
      prestation.invoiceTitle ||
      prestation.invoiceDescription ||
      prestation.invoiceDate ||
      prestation.showDescriptionOnInvoice === false ||
      prestation.showDurationOnInvoice === false ||
      prestation.showCodeOnInvoice === false ||
      prestation.showDateOnInvoice === false
    );
    this.showInvoiceDisplayOptions = hasCustomDisplay;
    const currentType = prestation.invoiceTypeOfService;
    this.serviceTypeSearch = currentType
      ? `${currentType.description || ''} (${currentType.code || ''})`.trim()
      : '';
    this.isServiceTypeDropdownOpen = false;
    this.lastAutoFilledInfo = null;
    this.selectedDoneByUser = prestation.doneBy || null;
    this.showModal = true;
  }

  closeModal(): void {
    this.isServiceTypeDropdownOpen = false;
    this.showModal = false;
  }

  get filteredTypesOfService(): InvoiceTypeOfService[] {
    const selectedId = this.prestationForm.get('invoiceTypeOfServiceId')?.value;
    const base = (this.typesOfService || []).filter(t => t.actif !== false || t.id === selectedId);
    const q = this.normalizeSearch(this.serviceTypeSearch);
    if (!q) return base;
    // Si le champ correspond exactement au libellé déjà sélectionné, afficher toute la liste pour faciliter un changement
    const selected = base.find(t => t.id === selectedId);
    if (selected && this.normalizeSearch(`${selected.description || ''} (${selected.code || ''})`) === q) {
      return base;
    }
    return base.filter(t =>
      this.normalizeSearch(t.description || '').includes(q) ||
      this.normalizeSearch(t.code || '').includes(q)
    );
  }

  private normalizeSearch(value: string): string {
    return (value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  onServiceTypeFocus(): void {
    this.isServiceTypeDropdownOpen = true;
  }

  onServiceTypeSearchChange(value: string): void {
    this.serviceTypeSearch = value;
    this.isServiceTypeDropdownOpen = true;
    const selectedId = this.prestationForm.get('invoiceTypeOfServiceId')?.value;
    if (selectedId) {
      const selected = this.typesOfService.find(t => t.id === selectedId);
      const selectedLabel = selected ? `${selected.description || ''} (${selected.code || ''})`.trim() : '';
      if (value.trim() !== selectedLabel) {
        this.prestationForm.get('invoiceTypeOfServiceId')?.setValue(null);
      }
    }
  }

  selectServiceType(type: InvoiceTypeOfService): void {
    this.prestationForm.get('invoiceTypeOfServiceId')?.setValue(type.id ?? null);
    this.prestationForm.get('invoiceTypeOfServiceId')?.markAsTouched();
    this.serviceTypeSearch = `${type.description || ''} (${type.code || ''})`.trim();
    this.isServiceTypeDropdownOpen = false;

    const infoControl = this.prestationForm.get('info');
    const currentInfo = (infoControl?.value || '').trim();
    if (!currentInfo || (this.lastAutoFilledInfo !== null && currentInfo === this.lastAutoFilledInfo)) {
      const defaultDesc = (type.description || '').trim();
      infoControl?.setValue(defaultDesc);
      this.lastAutoFilledInfo = defaultDesc;
    }
  }

  clearServiceType(): void {
    this.serviceTypeSearch = '';
    this.prestationForm.get('invoiceTypeOfServiceId')?.setValue(null);
    this.isServiceTypeDropdownOpen = true;
  }

  closeServiceTypeDropdownDelayed(): void {
    setTimeout(() => {
      this.isServiceTypeDropdownOpen = false;
    }, 180);
  }

  copyInternalInfoToInvoiceDescription(): void {
    const info = this.prestationForm.get('info')?.value || '';
    this.prestationForm.get('invoiceDescription')?.setValue(info);
  }

  get selectedTypeForPreview(): InvoiceTypeOfService | undefined {
    const id = this.prestationForm.get('invoiceTypeOfServiceId')?.value;
    return this.typesOfService.find(t => String(t.id) === String(id));
  }

  private formatDateFr(dateStr?: string | Date | null): string | null {
    if (!dateStr) return null;
    const raw = typeof dateStr === 'string' ? dateStr.substring(0, 10) : new Date(dateStr).toISOString().substring(0, 10);
    const parts = raw.split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : raw;
  }

  get previewInvoiceTitle(): string {
    const customTitle = (this.prestationForm.get('invoiceTitle')?.value || '').trim();
    const showCode = this.prestationForm.get('showCodeOnInvoice')?.value !== false;
    const showDate = this.prestationForm.get('showDateOnInvoice')?.value !== false;
    const type = this.selectedTypeForPreview;
    const code = type?.code || '';
    const defaultTitle = type?.description || 'Prestation';
    const baseTitle = customTitle || defaultTitle;
    const titled = showCode && code ? `${code} - ${baseTitle}` : baseTitle;
    const rawDate = (this.prestationForm.get('invoiceDate')?.value || '').trim() || this.prestationForm.get('serviceDate')?.value;
    const formattedDate = showDate ? this.formatDateFr(rawDate) : null;
    return formattedDate ? `${formattedDate} — ${titled}` : titled;
  }

  get previewInvoiceDescription(): string | null {
    if (this.prestationForm.get('showDescriptionOnInvoice')?.value === false) return null;
    const customDesc = (this.prestationForm.get('invoiceDescription')?.value || '').trim();
    if (customDesc) return customDesc;
    const internalInfo = (this.prestationForm.get('info')?.value || '').trim();
    return internalInfo || null;
  }

  get previewInvoiceDuration(): string {
    if (this.prestationForm.get('showDurationOnInvoice')?.value === false) return '—';
    return `${this.prestationForm.get('nbrOfMinutes')?.value || 0} min`;
  }

  get invoiceDisplaySummary(): string {
    const parts: string[] = [];
    if (this.prestationForm.get('showDateOnInvoice')?.value !== false) parts.push('Date');
    parts.push((this.prestationForm.get('invoiceTitle')?.value || '').trim() ? 'Titre perso.' : 'Titre auto');
    if (this.prestationForm.get('showCodeOnInvoice')?.value !== false) parts.push('Code');
    if (this.prestationForm.get('showDescriptionOnInvoice')?.value !== false) parts.push('Description');
    if (this.prestationForm.get('showDurationOnInvoice')?.value !== false) parts.push('Durée');
    return parts.join(' • ');
  }

  openUserSelection(): void {
    this.showUserSelectionDialog = true;
  }

  onUserSelectionConfirmed(userIds: string[]): void {
    if (userIds.length > 0) {
      this.selectedDoneByUser = this.users.find(u => String(u.id) === userIds[0]) || null;
    } else {
      this.selectedDoneByUser = null;
    }
    this.showUserSelectionDialog = false;
  }

  onUserSelectionClosed(): void {
    this.showUserSelectionDialog = false;
  }

  assignToMe(): void {
    if (this.currentUser) {
      this.selectedDoneByUser = this.currentUser;
    }
  }

  generateInvoice(): void {
    if (!this.prestations || this.prestations.length === 0) {
      this.alertService.displayMessage('Info', 'Aucune prestation à facturer.', 'info');
      return;
    }

    this.generatedTimeEntries = this.prestations.map((p) => {
      return {
        invoiceDossierService: p,
        nbrOfMinutes: p.nbrOfMinutes || 0,
        price5min: p.invoiceTypeOfService?.price5min || 0,
        invoiceTitle: p.invoiceTitle || null,
        invoiceDescription: p.invoiceDescription || null,
        showDescriptionOnInvoice: p.showDescriptionOnInvoice !== false,
        showDurationOnInvoice: p.showDurationOnInvoice !== false,
        showCodeOnInvoice: p.showCodeOnInvoice !== false,
        invoiceDate: p.invoiceDate || null,
        showDateOnInvoice: p.showDateOnInvoice !== false
      } as InvoiceTimeEntry;
    });

    this.showGenerateInvoiceModal = true;
  }

  closeGenerateInvoiceModal(): void {
    this.showGenerateInvoiceModal = false;
  }

  onConfirmGeneration(selectedItems: InvoiceTimeEntry[]): void {
    if (selectedItems.length === 0) {
      this.closeGenerateInvoiceModal();
      return;
    }

    const subtotalAmount = selectedItems.reduce((sum, item) => {
      const minutes = item.nbrOfMinutes || 0;
      const price = item.price5min || 0;
      return sum + ((minutes / 5) * price);
    }, 0);

    const taxRate = 20; // Default VAT
    const totalAmount = subtotalAmount + (subtotalAmount * (taxRate / 100));

    const newInvoice: any = {
      status: 'DRAFT',
      issueDate: new Date().toISOString(),
      dueDate: new Date(new Date().setDate(new Date().getDate() + 30)).toISOString(), // 30 days later
      invoiceTimeEntries: selectedItems,
      subtotalAmount: subtotalAmount,
      taxRate: taxRate,
      totalAmount: totalAmount,
      dunningLevel: 0,
      isDisputed: false,
      dossier: { id: Number(this.dossierId) }
    };

    this.invoiceService.create(newInvoice).subscribe({
      next: () => {
        this.alertService.displayMessage('Succès', 'Facture brouillon générée avec succès.', 'success');
        this.closeGenerateInvoiceModal();
        this.loadPrestations();
      },
      error: (err) => {
        console.error('Erreur lors de la génération de la facture:', err);
        this.alertService.displayMessage('Erreur', 'Erreur lors de la génération de la facture.', 'error');
      }
    });
  }

  onSubmit(): void {
    if (this.prestationForm.valid) {
      const formValue = this.prestationForm.value;
      const type = this.typesOfService.find(t => String(t.id) === String(formValue.invoiceTypeOfServiceId));
      const newPrestation: InvoiceDossierService = {
        id: this.editingPrestationId || undefined,
        serviceDate: formValue.serviceDate,
        info: formValue.info,
        nbrOfMinutes: formValue.nbrOfMinutes,
        dossier: { id: Number(this.dossierId) } as any,
        invoiceTypeOfService: type,
        status: formValue.status,
        doneBy: this.selectedDoneByUser || undefined,
        invoiceTitle: (formValue.invoiceTitle || '').trim() || null,
        invoiceDescription: (formValue.invoiceDescription || '').trim() || null,
        showDescriptionOnInvoice: formValue.showDescriptionOnInvoice !== false,
        showDurationOnInvoice: formValue.showDurationOnInvoice !== false,
        showCodeOnInvoice: formValue.showCodeOnInvoice !== false,
        invoiceDate: (formValue.invoiceDate || '').trim() || null,
        showDateOnInvoice: formValue.showDateOnInvoice !== false
      };

      if (this.editingPrestationId) {
        this.prestationService.update(newPrestation).subscribe({
          next: () => {
            this.alertService.success('Prestation mise à jour avec succès');
            this.closeModal();
            this.loadPrestations();
          },
          error: (err) => {
            console.error(err);
            this.alertService.displayMessage('Erreur', 'Impossible de mettre à jour la prestation', 'error');
          }
        });
      } else {
        this.prestationService.create(newPrestation).subscribe({
          next: () => {
            this.alertService.success('Prestation ajoutée avec succès');
            this.closeModal();
            this.loadPrestations();
          },
          error: (err) => {
            console.error(err);
            this.alertService.displayMessage('Erreur', 'Impossible d\'ajouter la prestation', 'error');
          }
        });
      }
    }
  }

  runAiAudit(): void {
    if (!this.dossierId || this.isAuditingAi) return;
    this.isAuditingAi = true;
    this.showAiPanel = true;
    this.aiAuditService.auditDossier(this.dossierId).subscribe({
      next: (res) => {
        this.aiAuditResult = res;
        this.aiProposals = (res.proposals || []).map(p => ({ ...p }));
        this.isAuditingAi = false;
      },
      error: (err) => {
        console.error('Erreur audit IA prestations:', err);
        this.isAuditingAi = false;
        this.alertService.displayMessage('Erreur', 'Impossible d\'exécuter la vérification IA des prestations.', 'error');
      }
    });
  }

  closeAiPanel(): void {
    this.showAiPanel = false;
  }

  getProposalEstimatedAmount(p: PrestationProposal): number {
    const type = this.typesOfService.find(t => String(t.id) === String(p.invoiceTypeOfServiceId));
    const price5 = type?.price5min ?? 0;
    const mins = Number(p.nbrOfMinutes) || 0;
    return Math.round(((mins / 5) * price5) * 100) / 100;
  }

  getSourceBadgeClass(sourceType: string): string {
    switch (sourceType) {
      case 'EMAIL': return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'APPOINTMENT': return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'EVENT': return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'TASK': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'NOTE': return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      default: return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  }

  getSourceTypeLabel(sourceType: string): string {
    switch (sourceType) {
      case 'EMAIL': return '📧 Email';
      case 'APPOINTMENT': return '📅 Rendez-vous';
      case 'EVENT': return '⚖️ Événement';
      case 'TASK': return '✅ Tâche';
      case 'NOTE': return '📝 Note';
      default: return sourceType;
    }
  }

  acceptAiProposal(proposal: PrestationProposal): void {
    if (!this.dossierId || this.processingSourceKey) return;
    if (!proposal.info?.trim()) {
      this.alertService.displayMessage('Champ requis', 'Veuillez renseigner la description de la prestation.', 'warning');
      return;
    }
    this.processingSourceKey = proposal.sourceKey;
    this.aiAuditService.acceptProposal(this.dossierId, {
      sourceKey: proposal.sourceKey,
      serviceDate: proposal.serviceDate,
      info: proposal.info.trim(),
      invoiceTypeOfServiceId: proposal.invoiceTypeOfServiceId ? Number(proposal.invoiceTypeOfServiceId) : null,
      nbrOfMinutes: Math.max(5, Number(proposal.nbrOfMinutes) || 15),
      doneById: this.currentUser?.id ? Number(this.currentUser.id) : null,
      status: InvoiceDossierServiceStatusEnum.A_FACTURE
    }).subscribe({
      next: () => {
        this.aiProposals = this.aiProposals.filter(p => p.sourceKey !== proposal.sourceKey);
        this.processingSourceKey = null;
        this.alertService.success('Prestation acceptée et ajoutée au dossier.');
        this.loadPrestations();
      },
      error: (err) => {
        console.error(err);
        this.processingSourceKey = null;
        this.alertService.displayMessage('Erreur', 'Impossible d\'accepter cette prestation.', 'error');
      }
    });
  }

  rejectAiProposal(proposal: PrestationProposal): void {
    if (!this.dossierId || this.processingSourceKey) return;
    this.processingSourceKey = proposal.sourceKey;
    this.aiAuditService.rejectProposal(this.dossierId, proposal.sourceKey, proposal.info).subscribe({
      next: () => {
        this.aiProposals = this.aiProposals.filter(p => p.sourceKey !== proposal.sourceKey);
        if (this.aiAuditResult) {
          this.aiAuditResult.ignoredDecisionsCount = (this.aiAuditResult.ignoredDecisionsCount || 0) + 1;
        }
        this.processingSourceKey = null;
      },
      error: (err) => {
        console.error(err);
        this.processingSourceKey = null;
        this.alertService.displayMessage('Erreur', 'Impossible de refuser cette proposition.', 'error');
      }
    });
  }

  async acceptAllAiProposals(): Promise<void> {
    if (!this.dossierId || this.isAcceptingAll || this.aiProposals.length === 0) return;
    this.isAcceptingAll = true;
    const batch = [...this.aiProposals];
    let accepted = 0;
    for (const proposal of batch) {
      try {
        await new Promise<void>((resolve, reject) => {
          this.aiAuditService.acceptProposal(this.dossierId, {
            sourceKey: proposal.sourceKey,
            serviceDate: proposal.serviceDate,
            info: proposal.info.trim(),
            invoiceTypeOfServiceId: proposal.invoiceTypeOfServiceId ? Number(proposal.invoiceTypeOfServiceId) : null,
            nbrOfMinutes: Math.max(5, Number(proposal.nbrOfMinutes) || 15),
            doneById: this.currentUser?.id ? Number(this.currentUser.id) : null,
            status: InvoiceDossierServiceStatusEnum.A_FACTURE
          }).subscribe({
            next: () => {
              this.aiProposals = this.aiProposals.filter(p => p.sourceKey !== proposal.sourceKey);
              accepted++;
              resolve();
            },
            error: reject
          });
        });
      } catch {
        // Continuer sur les autres
      }
    }
    this.isAcceptingAll = false;
    if (accepted > 0) {
      this.alertService.success(`${accepted} prestation(s) ajoutée(s) au dossier.`);
      this.loadPrestations();
    }
  }

  resetRejectedAiDecisions(): void {
    if (!this.dossierId) return;
    this.aiAuditService.resetRejected(this.dossierId).subscribe({
      next: () => {
        this.alertService.success('Historique des refus réinitialisé. Relance de l\'analyse...');
        this.runAiAudit();
      },
      error: () => {
        this.alertService.displayMessage('Erreur', 'Impossible de réinitialiser les refus.', 'error');
      }
    });
  }

  deletePrestation(prestation: InvoiceDossierService): void {
    if (!prestation?.id) return;
    if (!this.canEditPrestation(prestation)) {
      this.alertService.displayMessage(
        this.translate.instant('PRESTATIONS.ACTION_UNAUTHORIZED') || 'Action non autorisée',
        this.translate.instant('PRESTATIONS.CANNOT_DELETE_BILLED') || 'Impossible de supprimer une prestation déjà facturée ou en cours de facturation.',
        'warning'
      );
      return;
    }

    const title = this.translate.instant('PRESTATIONS.DELETE_CONFIRM_TITLE') || 'Supprimer la prestation';
    const msg = this.translate.instant('PRESTATIONS.DELETE_CONFIRM_MSG') || 'Voulez-vous vraiment supprimer cette prestation ?';

    this.alertService.confirmMessage(title, msg, 'warning').then(confirmed => {
      if (confirmed) {
        this.prestationService.delete(prestation.id).subscribe({
          next: () => {
            this.alertService.success(this.translate.instant('PRESTATIONS.DELETE_SUCCESS') || 'Prestation supprimée avec succès');
            this.loadPrestations();
          },
          error: (err) => {
            console.error(err);
            this.alertService.displayMessage(
              this.translate.instant('ALERT.ERROR_TITLE') || 'Erreur',
              this.translate.instant('PRESTATIONS.DELETE_ERROR') || 'Impossible de supprimer la prestation',
              'error'
            );
          }
        });
      }
    });
  }

  toggleNonFacturable(prestation: InvoiceDossierService): void {
    if (!this.canEditPrestation(prestation) || !prestation.id) return;

    const targetStatus = prestation.status === InvoiceDossierServiceStatusEnum.PAS_PRISE_EN_CHARGE
      ? InvoiceDossierServiceStatusEnum.A_FACTURE
      : InvoiceDossierServiceStatusEnum.PAS_PRISE_EN_CHARGE;

    const updated = { ...prestation, status: targetStatus };
    this.prestationService.update(updated).subscribe({
      next: () => {
        this.alertService.success(targetStatus === InvoiceDossierServiceStatusEnum.PAS_PRISE_EN_CHARGE
          ? 'Prestation marquée comme non facturable'
          : 'Prestation marquée à facturer');
        this.loadPrestations();
      },
      error: (err) => {
        console.error(err);
        this.alertService.displayMessage('Erreur', 'Impossible de modifier le statut de la prestation', 'error');
      }
    });
  }
}

