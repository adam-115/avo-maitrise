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
    externalReference = signal<string>('');
    documentTitle = signal<string>('');
    selectedInstitutionId = signal<string>('');
    selectedCabinetRecipientId = signal<string>('');

    cabinetBillingRecipients = computed(() =>
        (this.cabinetProfile()?.billingRecipients || []).filter(r => r.actif !== false)
    );

    timeEntries = signal<any[]>([]);

    statusOptions = Object.values(InvoiceStatusEnum);

    showGenerateInvoiceModal = signal<boolean>(false);
    unbilledEntries = signal<InvoiceTimeEntry[]>([]);
    editingDisplayIndex = signal<number | null>(null);
    showGlobalDisplayModal = signal<boolean>(false);
    applyDisplayToAll = false;
    globalDisplayDraft = {
        showCodeOnInvoice: true,
        showDescriptionOnInvoice: true,
        showDurationOnInvoice: true
    };
    displayDraft: {
        invoiceTitle: string;
        invoiceDescription: string;
        showCodeOnInvoice: boolean;
        showDescriptionOnInvoice: boolean;
        showDurationOnInvoice: boolean;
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
                this.externalReference.set(data.externalReference || '');
                this.documentTitle.set(data.documentTitle || '');
                if (data.dueDate) {
                    const dateObj = new Date(data.dueDate);
                    this.dueDate.set(dateObj.toISOString().split('T')[0]);
                }
                if (data.subtotalAmount > 0) {
                    this.vatRate.set(data.taxRate);
                }

                if (data.invoiceTimeEntries) {
                    this.timeEntries.set(data.invoiceTimeEntries.map(e => ({
                        ...e,
                        showCodeOnInvoice: e.showCodeOnInvoice !== false,
                        showDescriptionOnInvoice: e.showDescriptionOnInvoice !== false,
                        showDurationOnInvoice: e.showDurationOnInvoice !== false
                    })));
                }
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

    subtotalAmount = computed(() => {
        return this.timeEntries().reduce((sum, item) => sum + this.getEntryTotalHT(item), 0);
    });

    taxAmount = computed(() => {
        return this.subtotalAmount() * (this.vatRate() / 100);
    });

    totalAmount = computed(() => {
        return this.subtotalAmount() + this.taxAmount();
    });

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

    openDisplayDialog(index: number) {
        if (this.invoice()?.status !== 'DRAFT') return;
        const entry = this.timeEntries()[index];
        if (!entry) return;
        this.editingDisplayIndex.set(index);
        this.applyDisplayToAll = false;
        this.displayDraft = {
            invoiceTitle: entry.invoiceTitle || '',
            invoiceDescription: entry.invoiceDescription || '',
            showCodeOnInvoice: entry.showCodeOnInvoice !== false,
            showDescriptionOnInvoice: entry.showDescriptionOnInvoice !== false,
            showDurationOnInvoice: entry.showDurationOnInvoice !== false,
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
            target.showCodeOnInvoice = this.displayDraft.showCodeOnInvoice;
            target.showDescriptionOnInvoice = this.displayDraft.showDescriptionOnInvoice;
            target.showDurationOnInvoice = this.displayDraft.showDurationOnInvoice;

            if (this.applyDisplayToAll) {
                entries.forEach((e) => {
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
        return this.displayDraft.showCodeOnInvoice && this.displayDraft.defaultTypeCode
            ? `${this.displayDraft.defaultTypeCode} - ${base}`
            : base;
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
        const code = entry?.invoiceDossierService?.invoiceTypeOfService?.code || '';
        const typeDesc = entry?.invoiceDossierService?.invoiceTypeOfService?.description || '';
        const customTitle = (entry?.invoiceTitle || '').trim();
        const base = customTitle || typeDesc || 'Prestation';
        return showCode && code ? `${code} - ${base}` : base;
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

        this.invoiceDossierServiceService['http'].get<any>(`${this.invoiceDossierServiceService['apiUrl']}/search?dossier.id=${dossierId}`).subscribe({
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
                    showCodeOnInvoice: p.showCodeOnInvoice !== false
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
                const updatedInvoice: InvoiceEntity = {
                    ...currentInvoice,
                    status: this.status(),
                    dueDate: new Date(this.dueDate()),
                    note: this.note(),
                    subtotalAmount: this.subtotalAmount(),
                    taxRate: this.vatRate(),
                    totalAmount: this.totalAmount(),
                    invoiceTimeEntries: this.timeEntries(),
                    recipientType: this.recipientType(),
                    recipientName: isClientRecipient ? null : (this.recipientName().trim() || null),
                    recipientAddress: isClientRecipient ? null : (this.recipientAddress().trim() || null),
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

    getClientName(client: any): string {
        if (!client) return 'Client N/A';
        if (client.type === 'PERSONNE') {
            return `${client.nom || ''} ${client.prenom || ''}`.trim();
        }
        return client.nomCommercial || client.nom || `Client #${client.id}`;
    }
}
