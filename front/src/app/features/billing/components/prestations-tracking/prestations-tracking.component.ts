import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  BillingDashboardService,
  LawyerPrestationSummary,
  PrestationTracking
} from '../../services/billing-dashboard.service';
import { CabinetProfileService } from '../../../../services/cabinet-profile.service';
import { UserService } from '../../../../services/user.service';
import { User } from '../../../../appTypes';

@Component({
  selector: 'app-prestations-tracking',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './prestations-tracking.component.html'
})
export class PrestationsTrackingComponent implements OnInit {
  private readonly dashboardService = inject(BillingDashboardService);
  private readonly cabinetProfileService = inject(CabinetProfileService);
  private readonly userService = inject(UserService);

  tracking = signal<PrestationTracking | null>(null);
  users = signal<User[]>([]);
  isLoading = signal<boolean>(true);
  isExportingCsv = signal<boolean>(false);
  cabinetCurrency = signal<string>('€');

  // Filters
  activePreset = signal<string>('THIS_MONTH');
  startDate = signal<string>('');
  endDate = signal<string>('');
  selectedLawyerId = signal<string>('ALL');
  selectedStatus = signal<string>('ALL');
  assistanceJudiciaireOnly = signal<boolean>(false);
  searchTerm = signal<string>('');

  // Pagination & Tri
  currentPage = signal<number>(1);
  pageSize = signal<number>(15);
  pageSizeOptions = [10, 15, 25, 50];
  sortColumn = signal<'date' | 'lawyer' | 'dossier' | 'prestation' | 'duration' | 'amount' | 'status'>('date');
  sortDirection = signal<'asc' | 'desc'>('desc');

  filteredItems = computed(() => {
    const items = this.tracking()?.items || [];
    const q = this.searchTerm().toLowerCase().trim();
    const filtered = !q ? [...items] : items.filter(item =>
      (item.dossierRef && item.dossierRef.toLowerCase().includes(q)) ||
      (item.dossierTitre && item.dossierTitre.toLowerCase().includes(q)) ||
      (item.referenceAssistanceJudiciaire && item.referenceAssistanceJudiciaire.toLowerCase().includes(q)) ||
      (item.clientName && item.clientName.toLowerCase().includes(q)) ||
      (item.typeCode && item.typeCode.toLowerCase().includes(q)) ||
      (item.typeDescription && item.typeDescription.toLowerCase().includes(q)) ||
      (item.info && item.info.toLowerCase().includes(q)) ||
      (item.doneByName && item.doneByName.toLowerCase().includes(q)) ||
      (item.createdByName && item.createdByName.toLowerCase().includes(q))
    );

    const col = this.sortColumn();
    const dir = this.sortDirection() === 'asc' ? 1 : -1;

    return filtered.sort((a, b) => {
      let cmp = 0;
      switch (col) {
        case 'date': {
          const da = (a.serviceDate || a.creationDate || '').toString();
          const db = (b.serviceDate || b.creationDate || '').toString();
          cmp = da.localeCompare(db);
          break;
        }
        case 'lawyer': {
          const la = (a.doneByName || a.createdByName || '').toLowerCase();
          const lb = (b.doneByName || b.createdByName || '').toLowerCase();
          cmp = la.localeCompare(lb, 'fr');
          break;
        }
        case 'dossier': {
          const da = `${a.dossierRef || ''} ${a.dossierTitre || ''} ${a.clientName || ''}`.toLowerCase();
          const db = `${b.dossierRef || ''} ${b.dossierTitre || ''} ${b.clientName || ''}`.toLowerCase();
          cmp = da.localeCompare(db, 'fr');
          break;
        }
        case 'prestation': {
          const pa = `${a.typeCode || ''} ${a.typeDescription || ''} ${a.info || ''}`.toLowerCase();
          const pb = `${b.typeCode || ''} ${b.typeDescription || ''} ${b.info || ''}`.toLowerCase();
          cmp = pa.localeCompare(pb, 'fr');
          break;
        }
        case 'duration':
          cmp = (a.nbrOfMinutes || 0) - (b.nbrOfMinutes || 0);
          break;
        case 'amount':
          cmp = (Number(a.amountHT) || 0) - (Number(b.amountHT) || 0);
          break;
        case 'status':
          cmp = this.getStatusLabel(a.status).localeCompare(this.getStatusLabel(b.status), 'fr');
          break;
      }
      return cmp * dir;
    });
  });

  totalPages = computed(() => Math.max(1, Math.ceil(this.filteredItems().length / this.pageSize())));

  paginatedItems = computed(() => {
    const list = this.filteredItems();
    const safePage = Math.min(Math.max(1, this.currentPage()), this.totalPages());
    const start = (safePage - 1) * this.pageSize();
    return list.slice(start, start + this.pageSize());
  });

  pageStartIndex = computed(() => {
    const total = this.filteredItems().length;
    if (total === 0) return 0;
    const safePage = Math.min(Math.max(1, this.currentPage()), this.totalPages());
    return (safePage - 1) * this.pageSize() + 1;
  });

  pageEndIndex = computed(() => {
    const total = this.filteredItems().length;
    if (total === 0) return 0;
    const safePage = Math.min(Math.max(1, this.currentPage()), this.totalPages());
    return Math.min(safePage * this.pageSize(), total);
  });

  visiblePages = computed(() => {
    const total = this.totalPages();
    const current = Math.min(Math.max(1, this.currentPage()), total);
    const pages: number[] = [];
    for (let p = Math.max(1, current - 2); p <= Math.min(total, current + 2); p++) {
      pages.push(p);
    }
    return pages;
  });

  ngOnInit(): void {
    this.cabinetProfileService.getProfile().subscribe({
      next: (p) => {
        if (p?.currency === 'EUR') this.cabinetCurrency.set('€');
        else if (p?.currency === 'USD') this.cabinetCurrency.set('$');
        else if (p?.currency) this.cabinetCurrency.set(p.currency);
      }
    });
    this.userService.findAll().subscribe({
      next: (res: any) => this.users.set(Array.isArray(res) ? res : (res?.content || []))
    });
    this.setPeriodPreset('THIS_MONTH');
  }

  setPeriodPreset(preset: 'TODAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'LAST_MONTH' | 'THIS_QUARTER' | 'ALL'): void {
    this.activePreset.set(preset);
    const now = new Date();
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    const fmt = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    if (preset === 'ALL') {
      this.startDate.set('');
      this.endDate.set('');
    } else if (preset === 'TODAY') {
      const today = fmt(now);
      this.startDate.set(today);
      this.endDate.set(today);
    } else if (preset === 'THIS_WEEK') {
      const day = now.getDay();
      const diffToMonday = day === 0 ? -6 : 1 - day;
      const monday = new Date(now);
      monday.setDate(now.getDate() + diffToMonday);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      this.startDate.set(fmt(monday));
      this.endDate.set(fmt(sunday));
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
    }
    this.loadData();
  }

  onDateChange(): void {
    this.activePreset.set('CUSTOM');
    this.loadData();
  }

  onSearchChange(val: string): void {
    this.searchTerm.set(val);
    this.currentPage.set(1);
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(Number(size) || 15);
    this.currentPage.set(1);
  }

  goToPage(page: number): void {
    this.currentPage.set(Math.min(Math.max(1, page), this.totalPages()));
  }

  sortBy(column: 'date' | 'lawyer' | 'dossier' | 'prestation' | 'duration' | 'amount' | 'status'): void {
    if (this.sortColumn() === column) {
      this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortColumn.set(column);
      this.sortDirection.set(column === 'date' || column === 'duration' || column === 'amount' ? 'desc' : 'asc');
    }
    this.currentPage.set(1);
  }

  toggleLawyerCard(summary: LawyerPrestationSummary): void {
    if (!summary.lawyerId) return;
    const idStr = String(summary.lawyerId);
    if (this.selectedLawyerId() === idStr) {
      this.selectedLawyerId.set('ALL');
    } else {
      this.selectedLawyerId.set(idStr);
    }
    this.loadData();
  }

  toggleAssistanceJudiciaireFilter(): void {
    this.assistanceJudiciaireOnly.set(!this.assistanceJudiciaireOnly());
    this.loadData();
  }

  loadData(): void {
    this.isLoading.set(true);
    const lawyerId = this.selectedLawyerId() !== 'ALL' ? Number(this.selectedLawyerId()) : null;
    this.dashboardService.getPrestationsTracking({
      startDate: this.startDate() || undefined,
      endDate: this.endDate() || undefined,
      lawyerId,
      status: this.selectedStatus(),
      assistanceJudiciaireOnly: this.assistanceJudiciaireOnly()
    }).pipe(
      catchError((err) => {
        console.error('Error loading prestations tracking', err);
        return of(null);
      })
    ).subscribe((res) => {
      this.tracking.set(res);
      this.currentPage.set(1);
      this.isLoading.set(false);
    });
  }

  exportCsv(): void {
    if (this.isExportingCsv()) return;
    this.isExportingCsv.set(true);
    const lawyerId = this.selectedLawyerId() !== 'ALL' ? Number(this.selectedLawyerId()) : null;
    this.dashboardService.downloadPrestationsTrackingCsv({
      startDate: this.startDate() || undefined,
      endDate: this.endDate() || undefined,
      lawyerId,
      status: this.selectedStatus(),
      assistanceJudiciaireOnly: this.assistanceJudiciaireOnly()
    }).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `suivi-prestations-${this.startDate() || 'all'}_${this.endDate() || 'now'}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
        this.isExportingCsv.set(false);
      },
      error: (err) => {
        console.error('Error exporting CSV', err);
        this.isExportingCsv.set(false);
      }
    });
  }

  formatMinutes(minutes: number): string {
    if (!minutes || minutes <= 0) return '0 min';
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h === 0) return `${m} min`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m < 10 ? '0' : ''}${m}m`;
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case 'A_FACTURE': return 'À facturer';
      case 'EN_COURS_DE_FACTURATION': return 'En cours';
      case 'FACTUREE': return 'Facturée';
      default: return status || '—';
    }
  }

  getUserDisplayName(u: User): string {
    return `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.username || u.email || String(u.id);
  }
}
