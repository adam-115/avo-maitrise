import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { BillingDashboardService, VatSummary } from '../../services/billing-dashboard.service';
import { CabinetProfileService } from '../../../../services/cabinet-profile.service';

@Component({
  selector: 'app-vat-summary',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './vat-summary.component.html'
})
export class VatSummaryComponent implements OnInit {
  private readonly dashboardService = inject(BillingDashboardService);
  private readonly cabinetProfileService = inject(CabinetProfileService);

  vatSummary = signal<VatSummary | null>(null);
  vatRegime = signal<'ISSUED' | 'PAID'>('ISSUED');
  isLoading = signal<boolean>(true);
  isExportingCsv = signal<boolean>(false);
  isExportingPdf = signal<boolean>(false);
  cabinetCurrency = signal<string>('€');
  cabinetName = signal<string>('');
  cabinetVatNumber = signal<string>('');

  startDate = signal<string>('');
  endDate = signal<string>('');
  activePreset = signal<string>('THIS_QUARTER');
  searchTerm = signal<string>('');

  filteredEntries = computed(() => {
    const entries = this.vatSummary()?.entries || [];
    const q = this.searchTerm().toLowerCase().trim();
    if (!q) return entries;
    return entries.filter(e =>
      (e.numeroFacture && e.numeroFacture.toLowerCase().includes(q)) ||
      (e.clientName && e.clientName.toLowerCase().includes(q)) ||
      (e.dossierRef && e.dossierRef.toLowerCase().includes(q))
    );
  });

  ngOnInit(): void {
    this.loadProfile();
    this.setPeriodPreset('THIS_QUARTER');
  }

  private loadProfile(): void {
    this.cabinetProfileService.getProfile().subscribe({
      next: (profile) => {
        if (profile?.currency) {
          switch (profile.currency) {
            case 'EUR': this.cabinetCurrency.set('€'); break;
            case 'USD': this.cabinetCurrency.set('$'); break;
            default: this.cabinetCurrency.set(profile.currency);
          }
        }
        if (profile?.name) this.cabinetName.set(profile.name);
        if (profile?.vatNumber) this.cabinetVatNumber.set(profile.vatNumber);
      }
    });
  }

  setPeriodPreset(preset: 'ALL' | 'THIS_MONTH' | 'LAST_MONTH' | 'THIS_QUARTER' | 'LAST_QUARTER' | 'THIS_YEAR'): void {
    this.activePreset.set(preset);
    const now = new Date();
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    const fmt = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    if (preset === 'ALL') {
      this.startDate.set('');
      this.endDate.set('');
    } else if (preset === 'THIS_MONTH') {
      this.startDate.set(fmt(new Date(now.getFullYear(), now.getMonth(), 1)));
      this.endDate.set(fmt(new Date(now.getFullYear(), now.getMonth() + 1, 0)));
    } else if (preset === 'LAST_MONTH') {
      this.startDate.set(fmt(new Date(now.getFullYear(), now.getMonth() - 1, 1)));
      this.endDate.set(fmt(new Date(now.getFullYear(), now.getMonth(), 0)));
    } else if (preset === 'THIS_QUARTER') {
      const q = Math.floor(now.getMonth() / 3);
      this.startDate.set(fmt(new Date(now.getFullYear(), q * 3, 1)));
      this.endDate.set(fmt(new Date(now.getFullYear(), (q + 1) * 3, 0)));
    } else if (preset === 'LAST_QUARTER') {
      const q = Math.floor(now.getMonth() / 3) - 1;
      const year = q < 0 ? now.getFullYear() - 1 : now.getFullYear();
      const normalizedQ = q < 0 ? 3 : q;
      this.startDate.set(fmt(new Date(year, normalizedQ * 3, 1)));
      this.endDate.set(fmt(new Date(year, (normalizedQ + 1) * 3, 0)));
    } else if (preset === 'THIS_YEAR') {
      this.startDate.set(`${now.getFullYear()}-01-01`);
      this.endDate.set(`${now.getFullYear()}-12-31`);
    }

    this.loadVatSummary();
  }

  onDateChange(): void {
    this.activePreset.set('CUSTOM');
    this.loadVatSummary();
  }

  setVatRegime(regime: 'ISSUED' | 'PAID'): void {
    if (this.vatRegime() === regime) return;
    this.vatRegime.set(regime);
    this.loadVatSummary();
  }

  loadVatSummary(): void {
    this.isLoading.set(true);
    const sDate = this.startDate() || undefined;
    const eDate = this.endDate() || undefined;
    this.dashboardService.getVatSummary(sDate, eDate, this.vatRegime()).pipe(
      catchError((err) => {
        console.error('Error loading VAT summary', err);
        return of(null);
      })
    ).subscribe((summary) => {
      this.vatSummary.set(summary);
      this.isLoading.set(false);
    });
  }

  exportCsv(): void {
    if (this.isExportingCsv()) return;
    this.isExportingCsv.set(true);
    const sDate = this.startDate() || undefined;
    const eDate = this.endDate() || undefined;
    this.dashboardService.downloadVatSummaryCsv(sDate, eDate, this.vatRegime()).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `recap-tva-${sDate || 'all'}_${eDate || 'now'}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
        this.isExportingCsv.set(false);
      },
      error: (err) => {
        console.error('Error exporting VAT CSV', err);
        this.isExportingCsv.set(false);
      }
    });
  }

  printPage(): void {
    this.exportPdf(true);
  }

  exportPdf(inline = false): void {
    if (this.isExportingPdf()) return;
    this.isExportingPdf.set(true);
    const sDate = this.startDate() || undefined;
    const eDate = this.endDate() || undefined;
    this.dashboardService.downloadVatSummaryPdf(sDate, eDate, this.vatRegime(), inline).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        if (inline) {
          window.open(url, '_blank');
        } else {
          const a = document.createElement('a');
          a.href = url;
          a.download = `recap-tva-${sDate || 'all'}_${eDate || 'now'}.pdf`;
          a.click();
          window.URL.revokeObjectURL(url);
        }
        this.isExportingPdf.set(false);
      },
      error: (err) => {
        console.error('Error exporting VAT PDF', err);
        this.isExportingPdf.set(false);
      }
    });
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case 'PAID': return 'Payée';
      case 'ISSUED': return 'Émise';
      case 'PARTIALLY_PAID': return 'Partielle';
      case 'OVERDUE': return 'En retard';
      case 'DRAFT': return 'Brouillon';
      case 'CANCELLED': return 'Annulée';
      default: return status;
    }
  }
}
