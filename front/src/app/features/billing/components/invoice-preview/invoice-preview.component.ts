import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { InvoiceService } from '../../services/invoice.service';
import { CabinetProfileService } from '../../../../services/cabinet-profile.service';
import { AlertService } from '../../../../services/alert-service';
import { InvoiceEntity, CabinetProfile } from '../../../../appTypes';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-invoice-preview',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, TranslatePipe],
  templateUrl: './invoice-preview.component.html',
  styleUrl: './invoice-preview.component.css'
})
export class InvoicePreviewComponent implements OnInit {
  route = inject(ActivatedRoute);
  router = inject(Router);
  location = inject(Location);
  invoiceService = inject(InvoiceService);
  cabinetProfileService = inject(CabinetProfileService);
  alertService = inject(AlertService);

  invoice = signal<InvoiceEntity | null>(null);
  cabinetProfile = signal<CabinetProfile | null>(null);
  isLoading = signal<boolean>(true);
  isDownloadingPdf = signal<boolean>(false);
  isPrintingPdf = signal<boolean>(false);
  isCreatingCreditNote = signal<boolean>(false);
  showCreditNoteModal = signal<boolean>(false);
  creditNoteReason = '';
  copiedIban = signal<boolean>(false);

  // Derived VAT Rate
  vatRate = computed(() => {
    const inv = this.invoice();
    if (!inv || typeof inv.taxRate !== 'number') return 20;
    return inv.taxRate;
  });

  taxAmount = computed(() => {
    const inv = this.invoice();
    if (!inv) return 0;
    return (inv.subtotalAmount || 0) * (this.vatRate() / 100);
  });

  totalMinutes = computed(() => {
    const entries = this.invoice()?.invoiceTimeEntries || [];
    return entries.reduce((acc, curr) => acc + (curr.nbrOfMinutes || 0), 0);
  });

  totalHoursFormatted = computed(() => {
    const totalMin = this.totalMinutes();
    const hours = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    if (hours === 0) return `${mins} min`;
    if (mins === 0) return `${hours}h`;
    return `${hours}h ${mins}min`;
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.loadData(Number(id));
      }
    });
  }

  loadData(invoiceId: number): void {
    this.isLoading.set(true);

    // Load Invoice
    this.invoiceService.findById(invoiceId).subscribe({
      next: (invData) => {
        if (invData?.invoiceTimeEntries?.length) {
          invData.invoiceTimeEntries = [...invData.invoiceTimeEntries].sort((a: any, b: any) => {
            const oa = a.displayOrder ?? Number.MAX_SAFE_INTEGER;
            const ob = b.displayOrder ?? Number.MAX_SAFE_INTEGER;
            if (oa !== ob) return oa - ob;
            return (a.id ?? 0) - (b.id ?? 0);
          });
        }
        if (invData?.expenses?.length) {
          invData.expenses = [...invData.expenses].sort((a: any, b: any) => {
            const oa = a.displayOrder ?? Number.MAX_SAFE_INTEGER;
            const ob = b.displayOrder ?? Number.MAX_SAFE_INTEGER;
            if (oa !== ob) return oa - ob;
            return (a.id ?? 0) - (b.id ?? 0);
          });
        }
        this.invoice.set(invData);
        // Load Profile
        this.cabinetProfileService.getProfile().subscribe({
          next: (profileData) => {
            this.cabinetProfile.set(profileData);
            this.isLoading.set(false);
          },
          error: (err) => {
            console.error('Erreur chargement profil', err);
            this.isLoading.set(false);
          }
        });
      },
      error: (err) => {
        console.error('Erreur chargement facture', err);
        this.isLoading.set(false);
      }
    });
  }

  goBack(): void {
    this.location.back();
  }

  editInvoice(): void {
    const inv = this.invoice();
    if (inv?.id) {
      this.router.navigate(['/home/billing/editor', inv.id]);
    }
  }

  navigateToClient(): void {
    const clientId = this.invoice()?.dossier?.client?.id;
    if (clientId) {
      this.router.navigate(['/home/client-details'], { queryParams: { id: clientId } });
    }
  }

  navigateToDossier(): void {
    const dossierId = this.invoice()?.dossier?.id;
    if (dossierId) {
      this.router.navigate(['/home/dossier-detail', dossierId]);
    }
  }

  printNative(): void {
    const inv = this.invoice();
    if (!inv || !inv.id || this.isPrintingPdf()) return;

    this.isPrintingPdf.set(true);
    this.invoiceService.downloadInvoicePdf(inv.id).subscribe({
      next: (blob) => {
        this.isPrintingPdf.set(false);
        const pdfBlob = new Blob([blob], { type: 'application/pdf' });
        const url = window.URL.createObjectURL(pdfBlob);
        const pdfWindow = window.open(url, '_blank');
        if (!pdfWindow) {
          // Si le navigateur bloque le pop-up, fallback sur un lien cliquable
          const link = document.createElement('a');
          link.href = url;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.click();
        }
      },
      error: (err) => {
        this.isPrintingPdf.set(false);
        console.error('Erreur lors de la génération du PDF pour impression', err);
        window.print();
      }
    });
  }

  printInvoice(): void {
    const inv = this.invoice();
    if (!inv || !inv.id) return;

    this.isDownloadingPdf.set(true);
    this.invoiceService.downloadInvoicePdf(inv.id).subscribe({
      next: (blob) => {
        this.isDownloadingPdf.set(false);
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Facture_${inv.numeroFacture || inv.id}.pdf`;
        link.target = '_blank';
        link.click();
      },
      error: (err) => {
        this.isDownloadingPdf.set(false);
        console.error('Erreur lors du téléchargement du PDF', err);
        window.print();
      }
    });
  }

  copyIban(): void {
    const iban = this.cabinetProfile()?.iban;
    if (iban) {
      navigator.clipboard.writeText(iban);
      this.copiedIban.set(true);
      setTimeout(() => this.copiedIban.set(false), 2500);
    }
  }

  getStatusBadgeClass(status?: string): string {
    switch (status) {
      case 'PAID':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-1 ring-emerald-500/20';
      case 'ISSUED':
        return 'bg-blue-50 text-blue-700 border-blue-200 ring-1 ring-blue-500/20';
      case 'PARTIALLY_PAID':
        return 'bg-cyan-50 text-cyan-700 border-cyan-200 ring-1 ring-cyan-500/20';
      case 'OVERDUE':
        return 'bg-rose-50 text-rose-700 border-rose-200 ring-1 ring-rose-500/20';
      case 'CANCELLED':
      case 'WRITTEN_OFF':
        return 'bg-slate-100 text-slate-500 border-slate-200 ring-1 ring-slate-400/20';
      case 'DRAFT':
      default:
        return 'bg-amber-50 text-amber-700 border-amber-200 ring-1 ring-amber-500/20';
    }
  }

  get clientName(): string {
    const client = this.invoice()?.dossier?.client;
    if (!client) return 'Client inconnu';
    if (client.type === 'SOCIETE' || client.type === 'INSTITUTION' || client.type === 'ASSOCIATION' || (client as any).nomCommercial || (client as any).nomSociete) {
      return (client as any).nomCommercial || (client as any).nomSociete || (client as any).nom || 'Société';
    }
    return `${(client as any).prenom || ''} ${(client as any).nom || ''}`.trim() || 'Client';
  }

  get clientAddress(): string {
    const client = this.invoice()?.dossier?.client;
    return client?.adresse || 'Adresse non renseignée';
  }

  get clientEmail(): string | undefined {
    return this.invoice()?.dossier?.client?.email;
  }

  get clientPhone(): string | undefined {
    return this.invoice()?.dossier?.client?.telephone;
  }

  get clientType(): string | undefined {
    return this.invoice()?.dossier?.client?.type;
  }

  get isThirdPartyRecipient(): boolean {
    const inv = this.invoice();
    return !!(inv?.recipientType && inv.recipientType !== 'CLIENT' && inv.recipientName?.trim());
  }

  get recipientDisplayName(): string {
    return this.isThirdPartyRecipient ? (this.invoice()!.recipientName!.trim()) : this.clientName;
  }

  get recipientDisplayAddress(): string {
    return this.isThirdPartyRecipient ? (this.invoice()?.recipientAddress?.trim() || '') : this.clientAddress;
  }

  get recipientBadgeLabel(): string | undefined {
    if (!this.isThirdPartyRecipient) return this.clientType;
    if (this.invoice()?.recipientType === 'BATONNIER') return 'Assistance Judiciaire';
    if (this.invoice()?.recipientType === 'INSTITUTION') return 'Institution';
    return 'Tiers payeur';
  }

  get isCreditNote(): boolean {
    return this.invoice()?.invoiceType === 'CREDIT_NOTE';
  }

  get canCreateCreditNote(): boolean {
    const inv = this.invoice();
    return !!(inv?.id && !this.isCreditNote && inv.status !== 'DRAFT');
  }

  openCreditNoteModal(): void {
    this.creditNoteReason = '';
    this.showCreditNoteModal.set(true);
  }

  closeCreditNoteModal(): void {
    this.showCreditNoteModal.set(false);
  }

  confirmCreateCreditNote(): void {
    const inv = this.invoice();
    if (!inv?.id || this.isCreatingCreditNote()) return;

    this.isCreatingCreditNote.set(true);
    this.invoiceService.createCreditNote(inv.id, this.creditNoteReason).subscribe({
      next: (creditNote) => {
        this.isCreatingCreditNote.set(false);
        this.showCreditNoteModal.set(false);
        this.alertService.success('Note de crédit brouillon créée — vous pouvez l\'ajuster avant émission.');
        if (creditNote?.id) {
          this.router.navigate(['/home/billing/editor', creditNote.id]);
        }
      },
      error: (err) => {
        this.isCreatingCreditNote.set(false);
        console.error('Erreur création note de crédit', err);
        this.alertService.displayMessage('Erreur', 'Impossible de générer la note de crédit.', 'error');
      }
    });
  }

  private formatDateFr(dateVal?: string | Date | null): string | null {
    if (!dateVal) return null;
    const raw = typeof dateVal === 'string' ? dateVal.substring(0, 10) : new Date(dateVal).toISOString().substring(0, 10);
    const parts = raw.split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : raw;
  }

  getEntryDisplayTitle(entry: any): string {
    const showCode = entry?.showCodeOnInvoice !== false;
    const showDate = entry?.showDateOnInvoice !== false;
    const code = entry?.invoiceDossierService?.invoiceTypeOfService?.code || '';
    const typeDesc = entry?.invoiceDossierService?.invoiceTypeOfService?.description || '';
    const customTitle = (entry?.invoiceTitle || '').trim();
    let titled: string;
    if (customTitle) {
      titled = showCode && code ? `${code} - ${customTitle}` : customTitle;
    } else if (showCode && code) {
      titled = typeDesc ? `${code} - ${typeDesc}` : code;
    } else {
      titled = typeDesc || 'Prestation';
    }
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

  getExpenseCategoryLabel(code?: string): string {
    switch ((code || '').toUpperCase()) {
      case 'HUISSIER': return 'Huissier de justice';
      case 'DEPLACEMENT': return 'Déplacement';
      case 'PARKING': return 'Parking / Péage';
      case 'PHOTOCOPIE': return 'Photocopies';
      case 'TIMBRE_GREFFE': return 'Frais de greffe / Timbres';
      case 'COURRIER': return 'Courrier / Envoi';
      case 'AUTRE': return 'Autre frais';
      default: return code || 'Frais';
    }
  }

  getExpenseDisplayTitle(exp: any): string {
    const showCat = exp?.showCategoryOnInvoice !== false;
    const catLabel = this.getExpenseCategoryLabel(exp?.category);
    const customTitle = (exp?.invoiceTitle || '').trim();
    if (customTitle) {
      return showCat ? `${catLabel} - ${customTitle}` : customTitle;
    }
    return showCat ? catLabel : (exp?.vatApplicable === false ? 'Débours (0% TVA)' : 'Frais');
  }

  getExpenseDisplayDescription(exp: any): string | null {
    if (exp?.showDescriptionOnInvoice === false) return null;
    const customDesc = (exp?.invoiceDescription || '').trim();
    if (customDesc) return customDesc;
    const internal = (exp?.description || '').trim();
    return internal || null;
  }
}

