import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { InvoiceService } from '../../services/invoice.service';
import { CabinetProfile, Institution, InvoiceEntity, InvoiceStatusEnum, InvoiceTimeEntry } from '../../../../appTypes';
import { AlertService } from '../../../../services/alert-service';
import { GenerateInvoiceDialog } from '../../../../dossier/generate-invoice-dialog/generate-invoice-dialog';
import { InvoiceDossierServiceService } from '../../../../services/invoice-dossier-service.service';
import { CabinetProfileService } from '../../../../services/cabinet-profile.service';
import { InstitutionService } from '../../../../services/institution.service';
import { DossierExpense, DossierExpenseService } from '../../../../services/dossier-expense.service';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
    selector: 'app-invoice-editor',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterModule, GenerateInvoiceDialog, TranslatePipe],
    templateUrl: './invoice-editor.component.html'
})
export class InvoiceEditorComponent implements OnInit {
    route = inject(ActivatedRoute);
    router = inject(Router);
    invoiceService = inject(InvoiceService);
    invoiceDossierServiceService = inject(InvoiceDossierServiceService);
    cabinetProfileService = inject(CabinetProfileService);
    institutionService = inject(InstitutionService);
    dossierExpenseService = inject(DossierExpenseService);
    alertService = inject(AlertService);
    location = inject(Location);

    invoiceId = signal<number | null>(null);
    invoice = signal<InvoiceEntity | null>(null);
    cabinetProfile = signal<CabinetProfile | null>(null);
    institutions = signal<Institution[]>([]);

    // Edit fields
    status = signal<InvoiceStatusEnum>(InvoiceStatusEnum.DRAFT);
    dueDate = signal<string>('');
    note = signal<string>('');
    vatRate = signal<number>(20);
    recipientType = signal<string>('CLIENT');
    recipientName = signal<string>('');
    recipientAddress = signal<string>('');
    ourReference = signal<string>('');
    externalReference = signal<string>('');
    documentTitle = signal<string>('');
    selectedInstitutionId = signal<string>('');
    selectedCabinetRecipientId = signal<string>('');

    cabinetBillingRecipients = computed(() =>
        (this.cabinetProfile()?.billingRecipients || []).filter(r => r.actif !== false)
    );

    timeEntries = signal<any[]>([]);
    invoiceExpenses = signal<DossierExpense[]>([]);

    // Ordre d'affichage & tri rapide (Prestations)
    entrySortBy = signal<'date' | 'amount' | 'code' | 'duration' | 'title' | null>(null);
    entrySortDir = signal<'asc' | 'desc'>('asc');
    draggedEntryIndex = signal<number | null>(null);
    dragOverEntryIndex = signal<number | null>(null);

    // Ordre d'affichage & tri rapide (Notes de frais / Débours)
    expenseSortBy = signal<'date' | 'amount' | 'category' | 'description' | 'vat' | null>(null);
    expenseSortDir = signal<'asc' | 'desc'>('asc');
    draggedExpenseIndex = signal<number | null>(null);
    dragOverExpenseIndex = signal<number | null>(null);
    showAddExpensesModal = signal<boolean>(false);
    availableUnbilledExpenses = signal<Array<DossierExpense & { selected: boolean }>>([]);

    // Dialogue Affichage sur la facture pour les notes de frais
    editingExpenseDisplayIndex = signal<number | null>(null);
    applyExpenseDisplayToAll = false;
    expenseDisplayDraft: {
        invoiceTitle: string;
        invoiceDescription: string;
        showCategoryOnInvoice: boolean;
        showDescriptionOnInvoice: boolean;
        showQuantityOnInvoice: boolean;
        categoryLabel: string;
        internalDescription: string;
        vatApplicable: boolean;
        quantity: number;
        unitAmount: number;
    } | null = null;

    statusOptions = Object.values(InvoiceStatusEnum);

    showGenerateInvoiceModal = signal<boolean>(false);
    isPrintingPdf = signal<boolean>(false);
    isDownloadingPdf = signal<boolean>(false);
    unbilledEntries = signal<InvoiceTimeEntry[]>([]);
    editingDisplayIndex = signal<number | null>(null);
    showGlobalDisplayModal = signal<boolean>(false);
    applyDisplayToAll = false;
    globalDisplayDraft = {
        showDateOnInvoice: true,
        showCodeOnInvoice: true,
        showDescriptionOnInvoice: true,
        showDurationOnInvoice: true
    };
    displayDraft: {
        invoiceTitle: string;
        invoiceDescription: string;
        invoiceDate: string;
        showDateOnInvoice: boolean;
        showCodeOnInvoice: boolean;
        showDescriptionOnInvoice: boolean;
        showDurationOnInvoice: boolean;
        defaultServiceDate: string;
        defaultTypeCode: string;
        defaultTypeDesc: string;
        internalInfo: string;
        nbrOfMinutes: number;
    } | null = null;

    ngOnInit() {
        this.cabinetProfileService.getProfile().subscribe({
            next: (p) => this.cabinetProfile.set(p),
            error: () => { }
        });
        this.institutionService.findAll(0, 200).subscribe({
            next: (res) => this.institutions.set(res?.content || []),
            error: () => { }
        });
        this.route.paramMap.subscribe(params => {
            const id = params.get('id');
            if (id) {
                this.invoiceId.set(Number(id));
                this.loadInvoice(this.invoiceId()!);
            }
        });
    }

    loadInvoice(id: number) {
        this.invoiceService.findById(id).subscribe({
            next: (data) => {
                this.invoice.set(data);
                this.status.set(data.status);
                this.note.set(data.note || '');
                this.recipientType.set(data.recipientType || 'CLIENT');
                this.recipientName.set(data.recipientName || '');
                this.recipientAddress.set(data.recipientAddress || '');
                this.ourReference.set(data.ourReference || '');
                const defaultAjRef = (data.dossier?.assistanceJudiciaire && data.dossier?.referenceAssistanceJudiciaire)
                    ? data.dossier.referenceAssistanceJudiciaire.trim()
                    : '';
                this.externalReference.set(data.externalReference || defaultAjRef);
                this.documentTitle.set(data.documentTitle || '');
                if (data.dueDate) {
                    const dateObj = new Date(data.dueDate);
                    this.dueDate.set(dateObj.toISOString().split('T')[0]);
                }
                if (data.subtotalAmount > 0) {
                    this.vatRate.set(data.taxRate);
                }

                if (data.invoiceTimeEntries) {
                    const sortedEntries = [...data.invoiceTimeEntries].sort((a: any, b: any) => {
                        const oa = a.displayOrder ?? Number.MAX_SAFE_INTEGER;
                        const ob = b.displayOrder ?? Number.MAX_SAFE_INTEGER;
                        if (oa !== ob) return oa - ob;
                        return (a.id ?? 0) - (b.id ?? 0);
                    });
                    this.timeEntries.set(sortedEntries.map((e, idx) => ({
                        ...e,
                        displayOrder: e.displayOrder ?? (idx + 1),
                        showDateOnInvoice: e.showDateOnInvoice !== false,
                        showCodeOnInvoice: e.showCodeOnInvoice !== false,
                        showDescriptionOnInvoice: e.showDescriptionOnInvoice !== false,
                        showDurationOnInvoice: e.showDurationOnInvoice !== false
                    })));
                } else {
                    this.timeEntries.set([]);
                }

                const sortedExpenses = [...(data.expenses || [])].sort((a: DossierExpense, b: DossierExpense) => {
                    const oa = a.displayOrder ?? Number.MAX_SAFE_INTEGER;
                    const ob = b.displayOrder ?? Number.MAX_SAFE_INTEGER;
                    if (oa !== ob) return oa - ob;
                    return (a.id ?? 0) - (b.id ?? 0);
                });
                this.invoiceExpenses.set(sortedExpenses.map((e: DossierExpense, idx: number) => ({
                    ...e,
                    displayOrder: e.displayOrder ?? (idx + 1),
                    showCategoryOnInvoice: e.showCategoryOnInvoice !== false,
                    showDescriptionOnInvoice: e.showDescriptionOnInvoice !== false,
                    showQuantityOnInvoice: e.showQuantityOnInvoice !== false
                })));
                this.entrySortBy.set(null);
                this.expenseSortBy.set(null);
            },
            error: (err) => {
                this.alertService.displayMessage('Erreur', 'Impossible de charger la facture', 'error');
                this.router.navigate(['/home/billing']);
            }
        });
    }

    // Calculs
    getEntryTotalHT(item: any): number {
        if (item?.isForfait) {
            return Number(item.forfaitAmount) || 0;
        }
        const minutes = item?.nbrOfMinutes || 0;
        const price = item?.price5min || 0;
        return (minutes / 5) * price;
    }

    getExpenseTotalHT(exp: DossierExpense): number {
        return (Number(exp?.quantity) || 0) * (Number(exp?.unitAmount) || 0);
    }

    prestationsSubtotal = computed(() => {
        return this.timeEntries().reduce((sum, item) => sum + this.getEntryTotalHT(item), 0);
    });

    taxableExpensesSubtotal = computed(() => {
        return this.invoiceExpenses().reduce((sum, exp) => {
            if (!exp.vatApplicable) return sum;
            return sum + this.getExpenseTotalHT(exp);
        }, 0);
    });

    disbursementsTotal = computed(() => {
        return this.invoiceExpenses().reduce((sum, exp) => {
            if (exp.vatApplicable) return sum;
            return sum + this.getExpenseTotalHT(exp);
        }, 0);
    });

    subtotalAmount = computed(() => {
        return this.prestationsSubtotal() + this.taxableExpensesSubtotal() + this.disbursementsTotal();
    });

    taxAmount = computed(() => {
        return (this.prestationsSubtotal() + this.taxableExpensesSubtotal()) * (this.vatRate() / 100);
    });

    totalAmount = computed(() => {
        return this.subtotalAmount() + this.taxAmount();
    });

    onExpenseChange() {
        this.invoiceExpenses.set(this.invoiceExpenses().map(e => ({
            ...e,
            totalAmount: Math.round(this.getExpenseTotalHT(e) * 100) / 100
        })));
    }

    openAddExpenses() {
        const dossierId = this.invoice()?.dossier?.id;
        if (!dossierId) return;
        this.dossierExpenseService.getUnbilledByDossier(Number(dossierId)).subscribe({
            next: (list) => {
                const currentIds = new Set(this.invoiceExpenses().map(e => e.id));
                const filtered = (list || [])
                    .filter(e => !currentIds.has(e.id))
                    .map(e => ({ ...e, selected: true }));
                this.availableUnbilledExpenses.set(filtered);
                this.showAddExpensesModal.set(true);
            },
            error: () => {
                this.alertService.displayMessage('Erreur', 'Impossible de charger les notes de frais du dossier', 'error');
            }
        });
    }

    confirmAddExpenses() {
        const toAdd = this.availableUnbilledExpenses()
            .filter(e => e.selected)
            .map(({ selected, ...exp }) => exp);
        if (toAdd.length > 0) {
            this.invoiceExpenses.set([...this.invoiceExpenses(), ...toAdd]);
            this.onExpenseChange();
        }
        this.showAddExpensesModal.set(false);
    }

    removeExpense(index: number) {
        this.alertService.confirmMessage(
            'Retirer la note de frais',
            'Voulez-vous retirer cette note de frais de la facture ? Elle redeviendra "À facturer" dans le dossier.',
            'warning'
        ).then(confirmed => {
            if (confirmed) {
                const updated = [...this.invoiceExpenses()];
                updated.splice(index, 1);
                this.invoiceExpenses.set(updated);
            }
        });
    }

    openExpenseDisplayDialog(index: number) {
        if (this.invoice()?.status !== 'DRAFT') return;
        const exp = this.invoiceExpenses()[index];
        if (!exp) return;
        this.editingExpenseDisplayIndex.set(index);
        this.applyExpenseDisplayToAll = false;
        this.expenseDisplayDraft = {
            invoiceTitle: exp.invoiceTitle || '',
            invoiceDescription: exp.invoiceDescription || '',
            showCategoryOnInvoice: exp.showCategoryOnInvoice !== false,
            showDescriptionOnInvoice: exp.showDescriptionOnInvoice !== false,
            showQuantityOnInvoice: exp.showQuantityOnInvoice !== false,
            categoryLabel: this.dossierExpenseService.getCategoryLabel(exp.category),
            internalDescription: exp.description || '',
            vatApplicable: exp.vatApplicable !== false,
            quantity: Number(exp.quantity) || 1,
            unitAmount: Number(exp.unitAmount) || 0
        };
    }

    closeExpenseDisplayDialog() {
        this.editingExpenseDisplayIndex.set(null);
        this.expenseDisplayDraft = null;
        this.applyExpenseDisplayToAll = false;
    }

    saveExpenseDisplayDialog() {
        const idx = this.editingExpenseDisplayIndex();
        if (idx === null || !this.expenseDisplayDraft) return;
        const list = [...this.invoiceExpenses()];
        const target = list[idx];
        if (target) {
            target.invoiceTitle = this.expenseDisplayDraft.invoiceTitle.trim() || null;
            target.invoiceDescription = this.expenseDisplayDraft.invoiceDescription.trim() || null;
            target.showCategoryOnInvoice = this.expenseDisplayDraft.showCategoryOnInvoice;
            target.showDescriptionOnInvoice = this.expenseDisplayDraft.showDescriptionOnInvoice;
            target.showQuantityOnInvoice = this.expenseDisplayDraft.showQuantityOnInvoice;

            if (this.applyExpenseDisplayToAll) {
                list.forEach(e => {
                    e.showCategoryOnInvoice = this.expenseDisplayDraft!.showCategoryOnInvoice;
                    e.showDescriptionOnInvoice = this.expenseDisplayDraft!.showDescriptionOnInvoice;
                    e.showQuantityOnInvoice = this.expenseDisplayDraft!.showQuantityOnInvoice;
                });
            }
            this.invoiceExpenses.set(list);
        }
        this.closeExpenseDisplayDialog();
    }

    copyExpenseInternalDescToDraft() {
        if (this.expenseDisplayDraft) {
            this.expenseDisplayDraft.invoiceDescription = this.expenseDisplayDraft.internalDescription;
        }
    }

    get expenseDraftPreviewTitle(): string {
        if (!this.expenseDisplayDraft) return '';
        const prefix = this.expenseDisplayDraft.vatApplicable ? '[Frais] ' : '[Débours - 0% TVA] ';
        const custom = this.expenseDisplayDraft.invoiceTitle.trim();
        if (custom) {
            return this.expenseDisplayDraft.showCategoryOnInvoice
                ? `${prefix}${this.expenseDisplayDraft.categoryLabel} - ${custom}`
                : custom;
        }
        return this.expenseDisplayDraft.showCategoryOnInvoice
            ? `${prefix}${this.expenseDisplayDraft.categoryLabel}`
            : (this.expenseDisplayDraft.vatApplicable ? 'Frais' : 'Débours (0% TVA)');
    }

    get expenseDraftPreviewDescription(): string | null {
        if (!this.expenseDisplayDraft || !this.expenseDisplayDraft.showDescriptionOnInvoice) return null;
        const custom = this.expenseDisplayDraft.invoiceDescription.trim();
        return custom || this.expenseDisplayDraft.internalDescription.trim() || null;
    }

    setEntryBillingMode(entry: any, isForfait: boolean) {
        if (this.invoice()?.status !== 'DRAFT') return;
        if (isForfait && (entry.forfaitAmount === null || entry.forfaitAmount === undefined)) {
            const currentCalc = ((entry.nbrOfMinutes || 0) / 5) * (entry.price5min || 0);
            entry.forfaitAmount = Math.round(currentCalc * 100) / 100;
        }
        entry.isForfait = isForfait;
        this.onEntryChange();
    }

    onEntryChange() {
        this.timeEntries.set([...this.timeEntries()]);
    }

    // --- Réordonnancement & Tri rapide des Prestations ---
    private getEntryEffectiveDate(entry: any): string {
        return this.normalizeDateToYmd(
            entry?.invoiceDate ||
            entry?.invoiceDossierService?.invoiceDate ||
            entry?.invoiceDossierService?.serviceDate ||
            entry?.invoiceDossierService?.creationDate
        );
    }

    sortTimeEntriesBy(criterion: 'date' | 'amount' | 'code' | 'duration' | 'title') {
        if (this.invoice()?.status !== 'DRAFT' || this.timeEntries().length <= 1) return;
        let dir: 'asc' | 'desc';
        if (this.entrySortBy() === criterion) {
            dir = this.entrySortDir() === 'asc' ? 'desc' : 'asc';
        } else {
            dir = (criterion === 'amount' || criterion === 'duration') ? 'desc' : 'asc';
        }
        this.entrySortBy.set(criterion);
        this.entrySortDir.set(dir);
        const mult = dir === 'asc' ? 1 : -1;

        const sorted = [...this.timeEntries()].sort((a, b) => {
            let cmp = 0;
            switch (criterion) {
                case 'date':
                    cmp = this.getEntryEffectiveDate(a).localeCompare(this.getEntryEffectiveDate(b));
                    break;
                case 'amount':
                    cmp = this.getEntryTotalHT(a) - this.getEntryTotalHT(b);
                    break;
                case 'code': {
                    const ca = (a?.invoiceDossierService?.invoiceTypeOfService?.code || '').toLowerCase();
                    const cb = (b?.invoiceDossierService?.invoiceTypeOfService?.code || '').toLowerCase();
                    cmp = ca.localeCompare(cb, 'fr');
                    break;
                }
                case 'duration':
                    cmp = (Number(a?.nbrOfMinutes) || 0) - (Number(b?.nbrOfMinutes) || 0);
                    break;
                case 'title': {
                    const ta = (a?.invoiceTitle || a?.invoiceDossierService?.invoiceTypeOfService?.description || '').toLowerCase();
                    const tb = (b?.invoiceTitle || b?.invoiceDossierService?.invoiceTypeOfService?.description || '').toLowerCase();
                    cmp = ta.localeCompare(tb, 'fr');
                    break;
                }
            }
            if (cmp === 0) {
                return ((a?.id ?? 0) - (b?.id ?? 0)) * mult;
            }
            return cmp * mult;
        }).map((e, idx) => ({ ...e, displayOrder: idx + 1 }));

        this.timeEntries.set(sorted);
    }

    moveEntry(index: number, delta: number) {
        if (this.invoice()?.status !== 'DRAFT') return;
        const list = [...this.timeEntries()];
        const target = index + delta;
        if (target < 0 || target >= list.length) return;
        const [moved] = list.splice(index, 1);
        list.splice(target, 0, moved);
        this.entrySortBy.set(null);
        this.timeEntries.set(list.map((e, idx) => ({ ...e, displayOrder: idx + 1 })));
    }

    onEntryDragStart(index: number, event: DragEvent) {
        if (this.invoice()?.status !== 'DRAFT') return;
        this.draggedEntryIndex.set(index);
        if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData('text/plain', String(index));
        }
    }

    onEntryDragOver(index: number, event: DragEvent) {
        if (this.draggedEntryIndex() === null || this.invoice()?.status !== 'DRAFT') return;
        event.preventDefault();
        if (event.dataTransfer) {
            event.dataTransfer.dropEffect = 'move';
        }
        if (this.dragOverEntryIndex() !== index) {
            this.dragOverEntryIndex.set(index);
        }
    }

    onEntryDrop(targetIndex: number, event: DragEvent) {
        event.preventDefault();
        const fromIndex = this.draggedEntryIndex();
        this.draggedEntryIndex.set(null);
        this.dragOverEntryIndex.set(null);
        if (fromIndex === null || fromIndex === targetIndex || this.invoice()?.status !== 'DRAFT') return;
        const list = [...this.timeEntries()];
        const [moved] = list.splice(fromIndex, 1);
        list.splice(targetIndex, 0, moved);
        this.entrySortBy.set(null);
        this.timeEntries.set(list.map((e, idx) => ({ ...e, displayOrder: idx + 1 })));
    }

    onEntryDragEnd() {
        this.draggedEntryIndex.set(null);
        this.dragOverEntryIndex.set(null);
    }

    // --- Réordonnancement & Tri rapide des Notes de frais / Débours ---
    sortExpensesBy(criterion: 'date' | 'amount' | 'category' | 'description' | 'vat') {
        if (this.invoice()?.status !== 'DRAFT' || this.invoiceExpenses().length <= 1) return;
        let dir: 'asc' | 'desc';
        if (this.expenseSortBy() === criterion) {
            dir = this.expenseSortDir() === 'asc' ? 'desc' : 'asc';
        } else {
            dir = criterion === 'amount' ? 'desc' : 'asc';
        }
        this.expenseSortBy.set(criterion);
        this.expenseSortDir.set(dir);
        const mult = dir === 'asc' ? 1 : -1;

        const sorted = [...this.invoiceExpenses()].sort((a, b) => {
            let cmp = 0;
            switch (criterion) {
                case 'date':
                    cmp = (a.expenseDate || '').localeCompare(b.expenseDate || '');
                    break;
                case 'amount':
                    cmp = this.getExpenseTotalHT(a) - this.getExpenseTotalHT(b);
                    break;
                case 'category': {
                    const ca = this.dossierExpenseService.getCategoryLabel(a.category).toLowerCase();
                    const cb = this.dossierExpenseService.getCategoryLabel(b.category).toLowerCase();
                    cmp = ca.localeCompare(cb, 'fr');
                    break;
                }
                case 'description':
                    cmp = (a.description || '').toLowerCase().localeCompare((b.description || '').toLowerCase(), 'fr');
                    break;
                case 'vat':
                    cmp = (a.vatApplicable ? 0 : 1) - (b.vatApplicable ? 0 : 1);
                    break;
            }
            if (cmp === 0) {
                return ((a.id ?? 0) - (b.id ?? 0)) * mult;
            }
            return cmp * mult;
        }).map((e, idx) => ({ ...e, displayOrder: idx + 1 }));

        this.invoiceExpenses.set(sorted);
    }

    moveExpense(index: number, delta: number) {
        if (this.invoice()?.status !== 'DRAFT') return;
        const list = [...this.invoiceExpenses()];
        const target = index + delta;
        if (target < 0 || target >= list.length) return;
        const [moved] = list.splice(index, 1);
        list.splice(target, 0, moved);
        this.expenseSortBy.set(null);
        this.invoiceExpenses.set(list.map((e, idx) => ({ ...e, displayOrder: idx + 1 })));
    }

    onExpenseDragStart(index: number, event: DragEvent) {
        if (this.invoice()?.status !== 'DRAFT') return;
        this.draggedExpenseIndex.set(index);
        if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData('text/plain', String(index));
        }
    }

    onExpenseDragOver(index: number, event: DragEvent) {
        if (this.draggedExpenseIndex() === null || this.invoice()?.status !== 'DRAFT') return;
        event.preventDefault();
        if (event.dataTransfer) {
            event.dataTransfer.dropEffect = 'move';
        }
        if (this.dragOverExpenseIndex() !== index) {
            this.dragOverExpenseIndex.set(index);
        }
    }

    onExpenseDrop(targetIndex: number, event: DragEvent) {
        event.preventDefault();
        const fromIndex = this.draggedExpenseIndex();
        this.draggedExpenseIndex.set(null);
        this.dragOverExpenseIndex.set(null);
        if (fromIndex === null || fromIndex === targetIndex || this.invoice()?.status !== 'DRAFT') return;
        const list = [...this.invoiceExpenses()];
        const [moved] = list.splice(fromIndex, 1);
        list.splice(targetIndex, 0, moved);
        this.expenseSortBy.set(null);
        this.invoiceExpenses.set(list.map((e, idx) => ({ ...e, displayOrder: idx + 1 })));
    }

    onExpenseDragEnd() {
        this.draggedExpenseIndex.set(null);
        this.dragOverExpenseIndex.set(null);
    }

    private normalizeDateToYmd(dateVal?: string | Date | null): string {
        if (!dateVal) return '';
        if (typeof dateVal === 'string') return dateVal.substring(0, 10);
        return new Date(dateVal).toISOString().substring(0, 10);
    }

    private formatDateFr(dateVal?: string | Date | null): string | null {
        const ymd = this.normalizeDateToYmd(dateVal);
        if (!ymd) return null;
        const parts = ymd.split('-');
        return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : ymd;
    }

    openDisplayDialog(index: number) {
        if (this.invoice()?.status !== 'DRAFT') return;
        const entry = this.timeEntries()[index];
        if (!entry) return;
        this.editingDisplayIndex.set(index);
        this.applyDisplayToAll = false;
        const defaultSvcDate = this.normalizeDateToYmd(
            entry.invoiceDossierService?.invoiceDate ||
            entry.invoiceDossierService?.serviceDate ||
            entry.invoiceDossierService?.creationDate
        );
        this.displayDraft = {
            invoiceTitle: entry.invoiceTitle || '',
            invoiceDescription: entry.invoiceDescription || '',
            invoiceDate: this.normalizeDateToYmd(entry.invoiceDate) || defaultSvcDate,
            showDateOnInvoice: entry.showDateOnInvoice !== false,
            showCodeOnInvoice: entry.showCodeOnInvoice !== false,
            showDescriptionOnInvoice: entry.showDescriptionOnInvoice !== false,
            showDurationOnInvoice: entry.showDurationOnInvoice !== false,
            defaultServiceDate: defaultSvcDate,
            defaultTypeCode: entry.invoiceDossierService?.invoiceTypeOfService?.code || '',
            defaultTypeDesc: entry.invoiceDossierService?.invoiceTypeOfService?.description || '',
            internalInfo: entry.invoiceDossierService?.info || '',
            nbrOfMinutes: entry.nbrOfMinutes || 0
        };
    }

    closeDisplayDialog() {
        this.editingDisplayIndex.set(null);
        this.displayDraft = null;
        this.applyDisplayToAll = false;
    }

    saveDisplayDialog() {
        const idx = this.editingDisplayIndex();
        if (idx === null || !this.displayDraft) return;
        const entries = [...this.timeEntries()];
        const target = entries[idx];
        if (target) {
            target.invoiceTitle = this.displayDraft.invoiceTitle.trim() || null;
            target.invoiceDescription = this.displayDraft.invoiceDescription.trim() || null;
            target.invoiceDate = (this.displayDraft.invoiceDate || '').trim() || null;
            target.showDateOnInvoice = this.displayDraft.showDateOnInvoice;
            target.showCodeOnInvoice = this.displayDraft.showCodeOnInvoice;
            target.showDescriptionOnInvoice = this.displayDraft.showDescriptionOnInvoice;
            target.showDurationOnInvoice = this.displayDraft.showDurationOnInvoice;

            if (this.applyDisplayToAll) {
                entries.forEach((e) => {
                    e.showDateOnInvoice = this.displayDraft!.showDateOnInvoice;
                    e.showCodeOnInvoice = this.displayDraft!.showCodeOnInvoice;
                    e.showDescriptionOnInvoice = this.displayDraft!.showDescriptionOnInvoice;
                    e.showDurationOnInvoice = this.displayDraft!.showDurationOnInvoice;
                });
            }
            this.timeEntries.set(entries);
        }
        this.closeDisplayDialog();
    }

    openGlobalDisplayDialog() {
        if (this.invoice()?.status !== 'DRAFT' || this.timeEntries().length === 0) return;
        const entries = this.timeEntries();
        this.globalDisplayDraft = {
            showDateOnInvoice: entries.every(e => e.showDateOnInvoice !== false),
            showCodeOnInvoice: entries.every(e => e.showCodeOnInvoice !== false),
            showDescriptionOnInvoice: entries.every(e => e.showDescriptionOnInvoice !== false),
            showDurationOnInvoice: entries.every(e => e.showDurationOnInvoice !== false)
        };
        this.showGlobalDisplayModal.set(true);
    }

    closeGlobalDisplayDialog() {
        this.showGlobalDisplayModal.set(false);
    }

    applyGlobalDisplayDialog() {
        const updated = this.timeEntries().map(e => ({
            ...e,
            showDateOnInvoice: this.globalDisplayDraft.showDateOnInvoice,
            showCodeOnInvoice: this.globalDisplayDraft.showCodeOnInvoice,
            showDescriptionOnInvoice: this.globalDisplayDraft.showDescriptionOnInvoice,
            showDurationOnInvoice: this.globalDisplayDraft.showDurationOnInvoice
        }));
        this.timeEntries.set(updated);
        this.closeGlobalDisplayDialog();
    }

    copyInternalInfoToDraft() {
        if (this.displayDraft) {
            this.displayDraft.invoiceDescription = this.displayDraft.internalInfo;
        }
    }

    get draftPreviewTitle(): string {
        if (!this.displayDraft) return '';
        const custom = this.displayDraft.invoiceTitle.trim();
        const base = custom || this.displayDraft.defaultTypeDesc || 'Prestation';
        const titled = this.displayDraft.showCodeOnInvoice && this.displayDraft.defaultTypeCode
            ? `${this.displayDraft.defaultTypeCode} - ${base}`
            : base;
        const dateStr = this.displayDraft.showDateOnInvoice
            ? this.formatDateFr(this.displayDraft.invoiceDate || this.displayDraft.defaultServiceDate)
            : null;
        return dateStr ? `${dateStr} — ${titled}` : titled;
    }

    get draftPreviewDescription(): string | null {
        if (!this.displayDraft || !this.displayDraft.showDescriptionOnInvoice) return null;
        const custom = this.displayDraft.invoiceDescription.trim();
        if (custom) return custom;
        return this.displayDraft.internalInfo.trim() || null;
    }

    get draftPreviewDuration(): string {
        if (!this.displayDraft) return '—';
        return this.displayDraft.showDurationOnInvoice ? `${this.displayDraft.nbrOfMinutes} min` : '—';
    }

    getEntryDisplayTitle(entry: any): string {
        const showCode = entry?.showCodeOnInvoice !== false;
        const showDate = entry?.showDateOnInvoice !== false;
        const code = entry?.invoiceDossierService?.invoiceTypeOfService?.code || '';
        const typeDesc = entry?.invoiceDossierService?.invoiceTypeOfService?.description || '';
        const customTitle = (entry?.invoiceTitle || '').trim();
        const base = customTitle || typeDesc || 'Prestation';
        const titled = showCode && code ? `${code} - ${base}` : base;
        const rawDate = entry?.invoiceDate || entry?.invoiceDossierService?.invoiceDate || entry?.invoiceDossierService?.serviceDate || entry?.invoiceDossierService?.creationDate;
        const dateStr = showDate ? this.formatDateFr(rawDate) : null;
        return dateStr ? `${dateStr} — ${titled}` : titled;
    }

    getEntryDisplayDescription(entry: any): string | null {
        if (entry?.showDescriptionOnInvoice === false) return null;
        const customDesc = (entry?.invoiceDescription || '').trim();
        if (customDesc) return customDesc;
        const internalInfo = (entry?.invoiceDossierService?.info || '').trim();
        return internalInfo || null;
    }

    openAddPrestations() {
        const dossierId = this.invoice()?.dossier?.id;
        if (!dossierId) return;

        this.invoiceDossierServiceService['http'].get<any>(`${this.invoiceDossierServiceService['apiUrl']}/search?dossier.id=${dossierId}&size=1000&sort=serviceDate,desc&sort=id,desc`).subscribe({
            next: (res) => {
                const prestations = res.content || [];
                const eligible = prestations.filter((p: any) =>
                    p.status === 'A_FACTURE'
                );

                const mappedEntries: InvoiceTimeEntry[] = eligible.map((p: any) => ({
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
                }));

                const currentIds = this.timeEntries().map(e => e.invoiceDossierService?.id);
                const finalEntries = mappedEntries.filter(e => !currentIds.includes(e.invoiceDossierService?.id));

                this.unbilledEntries.set(finalEntries);
                this.showGenerateInvoiceModal.set(true);
            },
            error: (err: any) => {
                this.alertService.displayMessage('Erreur', 'Impossible de charger les prestations', 'error');
            }
        });
    }

    onConfirmAddPrestations(selectedItems: InvoiceTimeEntry[]) {
        const updatedEntries = [...this.timeEntries(), ...selectedItems];
        this.timeEntries.set(updatedEntries);
        this.showGenerateInvoiceModal.set(false);
        this.onEntryChange();
    }

    removeEntry(index: number) {
        this.alertService.confirmMessage(
            'Retirer la prestation',
            'Voulez-vous vraiment retirer cette prestation de la facture ?',
            'warning'
        ).then(confirmed => {
            if (confirmed) {
                const updatedEntries = [...this.timeEntries()];
                updatedEntries.splice(index, 1);
                this.timeEntries.set(updatedEntries);
                this.onEntryChange();
            }
        });
    }

    goBack() {
        this.location.back();
    }

    printPdf() {
        const inv = this.invoice();
        if (!inv || !inv.id || this.isPrintingPdf()) return;
        this.isPrintingPdf.set(true);
        this.invoiceService.downloadInvoicePdf(inv.id).subscribe({
            next: (blob: Blob) => {
                this.isPrintingPdf.set(false);
                const pdfBlob = new Blob([blob], { type: 'application/pdf' });
                const url = window.URL.createObjectURL(pdfBlob);
                const pdfWindow = window.open(url, '_blank');
                if (!pdfWindow) {
                    const link = document.createElement('a');
                    link.href = url;
                    link.target = '_blank';
                    link.click();
                }
                setTimeout(() => window.URL.revokeObjectURL(url), 60000);
            },
            error: () => {
                this.isPrintingPdf.set(false);
                this.alertService.displayMessage('Erreur', 'Impossible de générer le PDF pour impression.', 'error');
            }
        });
    }

    downloadPdf() {
        const inv = this.invoice();
        if (!inv || !inv.id || this.isDownloadingPdf()) return;
        this.isDownloadingPdf.set(true);
        this.invoiceService.downloadInvoicePdf(inv.id).subscribe({
            next: (blob: Blob) => {
                this.isDownloadingPdf.set(false);
                const url = window.URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = `Facture_${inv.numeroFacture || inv.id}.pdf`;
                link.click();
                window.URL.revokeObjectURL(url);
            },
            error: () => {
                this.isDownloadingPdf.set(false);
                this.alertService.displayMessage('Erreur', 'Impossible de télécharger le PDF de la facture.', 'error');
            }
        });
    }

    onRecipientTypeChange(newType: string) {
        this.recipientType.set(newType);
        if (newType === 'CLIENT') {
            this.selectedInstitutionId.set('');
            this.selectedCabinetRecipientId.set('');
            return;
        }
        if (newType === 'BATONNIER') {
            this.selectedInstitutionId.set('');
            const list = this.cabinetBillingRecipients();
            if (list.length > 0) {
                const preferred = list.find(r => r.isDefault) || list[0];
                if (preferred?.id) {
                    this.selectedCabinetRecipientId.set(String(preferred.id));
                }
                if (!this.recipientName().trim()) {
                    this.recipientName.set(preferred.recipientName || '');
                    this.recipientAddress.set(preferred.recipientAddress || '');
                }
            } else {
                const profile = this.cabinetProfile();
                if (!this.recipientName().trim()) {
                    this.recipientName.set(
                        profile?.batonnierName?.trim() || "À Monsieur le Bâtonnier\nDe l'Ordre des Avocats"
                    );
                }
                if (!this.recipientAddress().trim() && profile?.batonnierAddress?.trim()) {
                    this.recipientAddress.set(profile.batonnierAddress.trim());
                }
            }
        }
    }

    onCabinetRecipientSelected(recipientId: string) {
        this.selectedCabinetRecipientId.set(recipientId);
        const rec = this.cabinetBillingRecipients().find(r => String(r.id) === String(recipientId));
        if (!rec) return;
        this.recipientName.set(rec.recipientName || '');
        this.recipientAddress.set(rec.recipientAddress || '');
    }

    onInstitutionSelected(instId: string) {
        this.selectedInstitutionId.set(instId);
        const inst = this.institutions().find(i => String(i.id) === String(instId));
        if (!inst) return;
        const name = inst.nom || (inst as any).nomCommercial || '';
        const addressParts = [
            inst.adresse,
            inst.pays,
            inst.telephone ? `Tél : ${inst.telephone}` : ''
        ].filter(Boolean);
        this.recipientName.set(name);
        this.recipientAddress.set(addressParts.join('\n'));
    }

    saveInvoice() {
        const currentInvoice = this.invoice();
        if (!currentInvoice) return;

        this.alertService.confirmMessage(
            'Sauvegarder',
            'Voulez-vous vraiment enregistrer ces modifications ?',
            'question'
        ).then(confirmed => {
            if (confirmed) {
                const isClientRecipient = this.recipientType() === 'CLIENT';
                const orderedEntries = this.timeEntries().map((e, idx) => ({
                    ...e,
                    displayOrder: idx + 1
                }));
                const orderedExpenses = this.invoiceExpenses().map((e, idx) => ({
                    ...e,
                    displayOrder: idx + 1
                }));
                const updatedInvoice: InvoiceEntity = {
                    ...currentInvoice,
                    status: this.status(),
                    dueDate: new Date(this.dueDate()),
                    note: this.note(),
                    subtotalAmount: this.subtotalAmount(),
                    taxRate: this.vatRate(),
                    totalAmount: this.totalAmount(),
                    invoiceTimeEntries: orderedEntries,
                    expenseIds: orderedExpenses.filter(e => !!e.id).map(e => e.id!),
                    expenses: orderedExpenses,
                    recipientType: this.recipientType(),
                    recipientName: isClientRecipient ? null : (this.recipientName().trim() || null),
                    recipientAddress: isClientRecipient ? null : (this.recipientAddress().trim() || null),
                    ourReference: this.ourReference().trim() || null,
                    externalReference: this.externalReference().trim() || null,
                    documentTitle: this.documentTitle().trim() || null
                };

                this.invoiceService.update(updatedInvoice).subscribe({
                    next: (saved: any) => {
                        this.alertService.success('Facture mise à jour avec succès');
                        const targetId = saved?.id ?? currentInvoice.id;
                        if (targetId) {
                            this.loadInvoice(Number(targetId));
                        }
                    },
                    error: (err) => {
                        this.alertService.displayMessage('Erreur', 'Erreur lors de la sauvegarde de la facture', 'error');
                    }
                });
            }
        });
    }

    get defaultOurReference(): string {
        const d = this.invoice()?.dossier;
        if (!d) return 'Ex. Référence dossier';
        const titre = (d.titre || '').trim();
        const ref = (d.referenceInterne || '').trim();
        if (titre && ref) return `${titre} - ${ref}`;
        return ref || titre || 'Ex. Référence dossier';
    }

    getClientName(client: any): string {
        if (!client) return 'Client N/A';
        if (client.type === 'PERSONNE') {
            return `${client.nom || ''} ${client.prenom || ''}`.trim();
        }
        return client.nomCommercial || client.nom || `Client #${client.id}`;
    }
}
