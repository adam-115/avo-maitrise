import { Component, inject, OnInit } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DossierService } from '../../services/dossier.service';
import { ClientService } from '../../services/client-service';
import { DossierPrioriteService } from '../../services/dossier-priorite.service';
import { StatutDossierService } from '../../services/statut-dossier.service';
import { UserService } from '../../services/user.service';
import { Dossier as DossierModel, Client, StatutDossier, DossierPriorite, User } from '../../appTypes';
import { forkJoin } from 'rxjs';
import { PaginatedResponse } from '../../services/genericService/abstract-crud.service';
import { NavigationService } from '../../services/navigation-service';
import { TranslatePipe } from '@ngx-translate/core';
import { BillingDashboardService } from '../../features/billing/services/billing-dashboard.service';
import { ConflictSearchDialogComponent } from '../conflict-search-dialog/conflict-search-dialog.component';
import { KeycloakService } from '../../services/keycloak.service';

@Component({
  selector: 'app-dossier',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, TranslatePipe, ConflictSearchDialogComponent],
  templateUrl: './dossier.component.html',
  styleUrl: './dossier.component.css'
})
export class DossierComponent implements OnInit {
  private dossierService = inject(DossierService);
  private clientService = inject(ClientService);
  private priorityService = inject(DossierPrioriteService);
  private statusService = inject(StatutDossierService);
  private userService = inject(UserService);
  private router = inject(Router);
  private billingDashboardService = inject(BillingDashboardService);
  private keycloakService = inject(KeycloakService);

  dossiers: DossierModel[] = [];
  filteredDossiers: DossierModel[] = [];
  totalElements = 0;
  clients: Client[] = [];
  statuses: StatutDossier[] = [];
  priorities: DossierPriorite[] = [];
  users: User[] = [];
  loading = true;

  navigationService = inject(NavigationService);

  activeDossiersCount = 0;
  urgentDossiersCount = 0;
  createdThisMonthCount = 0;
  closedThisMonthCount = 0;
  closureRate = 0;

  unbilledHours = 0;
  unbilledAmount = 0;
  successRate = 11;

  searchTerm: string = '';
  statusFilter: string = 'Tous';
  lawyerFilter: string = 'Tous';
  deletedFilter: 'ACTIVE' | 'DELETED' | 'ALL' = 'ACTIVE';
  assistanceJudiciaireOnly = false;

  // Pagination
  currentPage = 1;
  pageSize = 6;
  showConflictSearchDialog = false;

  // Modale suppression logique dossier (ADMIN / AVOCAT)
  deleteModalDossier: DossierModel | null = null;
  deleteInProgress = false;

  get canManageDeletion(): boolean {
    return this.keycloakService.hasAnyRole(['ADMIN', 'DELETE_DATA']);
  }

  constructor() { }

  ngOnInit(): void {
    this.loadReferenceDataAndKpis();
    this.loadData();
    this.loadBillingKPIs();
  }

  /** Charge les référentiels (statuts, priorités, utilisateurs) et les KPIs SQL une seule fois. */
  loadReferenceDataAndKpis(): void {
    forkJoin({
      kpis: this.dossierService.getKpis(),
      statuses: this.statusService.getAll(),
      priorities: this.priorityService.getAll(),
      users: this.userService.getAll()
    }).subscribe({
      next: ({ kpis, statuses, priorities, users }) => {
        if (kpis) {
          this.activeDossiersCount = kpis.activeDossiersCount ?? 0;
          this.urgentDossiersCount = kpis.urgentDossiersCount ?? 0;
          this.createdThisMonthCount = kpis.createdThisMonthCount ?? 0;
          this.closedThisMonthCount = kpis.closedThisMonthCount ?? 0;
          this.closureRate = kpis.closureRate ?? 75;
        }
        this.statuses = (statuses as PaginatedResponse<StatutDossier>).content || [];
        this.priorities = (priorities as PaginatedResponse<DossierPriorite>).content || [];
        this.users = (users as PaginatedResponse<User>).content || [];
      },
      error: (err) => console.error('Error loading dossier KPIs / references', err)
    });
  }

  /** Charge uniquement la page courante (6 dossiers) sans recharger 1 000 dossiers ni tous les clients. */
  loadData(): void {
    this.loading = true;

    const tableFilters = {
      searchTerm: this.searchTerm,
      statusFilter: this.statusFilter,
      lawyerFilter: this.lawyerFilter,
      deletedFilter: this.deletedFilter,
      assistanceJudiciaireOnly: this.assistanceJudiciaireOnly ? 'true' : ''
    };

    this.dossierService.findAll(this.currentPage - 1, this.pageSize, 'dateOuverture,desc', tableFilters).subscribe({
      next: (dossiersRes) => {
        const page = dossiersRes as PaginatedResponse<DossierModel>;
        this.filteredDossiers = page.content || [];
        this.totalElements = page.totalElements || 0;
        this.loading = false;
      },
      error: (err) => {
        console.error('Error loading dossiers data', err);
        this.loading = false;
      }
    });
  }

  loadBillingKPIs(): void {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const pad = (n: number) => n < 10 ? `0${n}` : `${n}`;
    const startDate = `${firstDay.getFullYear()}-${pad(firstDay.getMonth() + 1)}-01`;
    const endDate = `${lastDay.getFullYear()}-${pad(lastDay.getMonth() + 1)}-${pad(lastDay.getDate())}`;

    forkJoin({
      unbilledMin: this.billingDashboardService.getUnbilledMinutes(startDate, endDate),
      unbilledAmt: this.billingDashboardService.getUnbilledAmounts(startDate, endDate)
    }).subscribe({
      next: (res) => {
        const totalMinutes = res.unbilledMin.count || 0;
        this.unbilledHours = Math.floor(totalMinutes / 60);
        this.unbilledAmount = res.unbilledAmt.ht || 0;
      },
      error: (err) => console.error('Error loading billing KPIs', err)
    });
  }

  get totalPages(): number {
    return Math.ceil(this.totalElements / this.pageSize) || 1;
  }

  get paginatedDossiers(): DossierModel[] {
    return this.filteredDossiers;
  }

  get currentEndIndex(): number {
    return Math.min(this.currentPage * this.pageSize, this.totalElements);
  }

  get pages(): number[] {
    const list: number[] = [];
    const total = this.totalPages;

    let start = Math.max(1, this.currentPage - 2);
    let end = Math.min(total, this.currentPage + 2);

    // Ajuster si on est près des bords (début ou fin) pour toujours afficher 5 pages si possible
    if (end - start < 4) {
      if (start === 1) {
        end = Math.min(total, start + 4);
      } else if (end === total) {
        start = Math.max(1, end - 4);
      }
    }

    for (let i = start; i <= end; i++) {
      list.push(i);
    }
    return list;
  }

  prevPage() {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.loadData();
    }
  }

  nextPage() {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.loadData();
    }
  }

  goToPage(page: number) {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
      this.loadData();
    }
  }

  filterDossiers() {
    this.currentPage = 1;
    this.loadData();
  }

  calculateKPIs(): void {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    // 1. Active dossiers count (not CLOS / ARCHIVE)
    this.activeDossiersCount = this.dossiers.filter(d => {
      const status = this.getStatus(d.statutID);
      if (!status) return true;
      const code = (status.code || '').toUpperCase();
      return code !== 'CLOS' && code !== 'TERMINE' && code !== 'ARCHIVE';
    }).length;

    // 2. Count urgent dossiers
    this.urgentDossiersCount = this.dossiers.filter(d => {
      const priority = this.getPriority(d.prioriteID);
      return priority && (priority.code === 'URGENT' || priority.label.toUpperCase() === 'URGENT');
    }).length;

    // 3. Count created this month using dateOuverture
    this.createdThisMonthCount = this.dossiers.filter(d => {
      if (!d.dateOuverture) return false;
      const date = new Date(d.dateOuverture);
      return date.getMonth() === currentMonth && date.getFullYear() === currentYear;
    }).length;

    // 4. Count closed this month using dateCloture
    this.closedThisMonthCount = this.dossiers.filter(d => {
      if (!d.dateCloture) return false;
      const date = new Date(d.dateCloture);
      return date.getMonth() === currentMonth && date.getFullYear() === currentYear;
    }).length;

    // 5. Closure rate calculation
    const totalThisMonth = this.createdThisMonthCount + this.closedThisMonthCount;
    this.closureRate = totalThisMonth > 0 ? Math.round((this.closedThisMonthCount / totalThisMonth) * 100) : 75; // 75% default baseline representation
  }

  getDossierClientName(dossier: DossierModel): string {
    const client = dossier.client as any;
    if (!client) return 'Non assigné';
    return client.nom || client.nomCommercial || client.email || 'Client inconnu';
  }

  getResponsableName(userOrId: any): string {
    if (!userOrId) return 'Non assigné';
    if (typeof userOrId === 'object' && userOrId.username) return userOrId.username;
    const user = this.users.find(u => String(u.id) === String(userOrId));
    return user ? user.username : 'Non assigné';
  }

  getStatus(statusOrId: any): StatutDossier | undefined {
    if (!statusOrId) return undefined;
    if (typeof statusOrId === 'object' && statusOrId.id) return statusOrId;
    return this.statuses.find(s => String(s.id) === String(statusOrId));
  }

  getPriority(priorityOrId: any): DossierPriorite | undefined {
    if (!priorityOrId) return undefined;
    if (typeof priorityOrId === 'object' && priorityOrId.id) return priorityOrId;
    return this.priorities.find(p => String(p.id) === String(priorityOrId));
  }

  getClientInitials(dossier: DossierModel): string {
    const name = this.getDossierClientName(dossier);
    if (!name || name === 'Non assigné' || name === 'Client inconnu') return 'CL';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }

  get isFiltered(): boolean {
    return !!this.searchTerm || this.statusFilter !== 'Tous' || this.lawyerFilter !== 'Tous' || this.deletedFilter !== 'ACTIVE' || this.assistanceJudiciaireOnly;
  }

  toggleAssistanceJudiciaireFilter(): void {
    this.assistanceJudiciaireOnly = !this.assistanceJudiciaireOnly;
    this.filterDossiers();
  }

  resetFilters(): void {
    this.searchTerm = '';
    this.statusFilter = 'Tous';
    this.lawyerFilter = 'Tous';
    this.deletedFilter = 'ACTIVE';
    this.assistanceJudiciaireOnly = false;
    this.currentPage = 1;
    this.loadData();
  }

  openDeleteDossierModal(dossier: DossierModel, event: Event): void {
    event.stopPropagation();
    if (!dossier.id || !this.canManageDeletion) return;
    this.deleteModalDossier = dossier;
  }

  closeDeleteDossierModal(): void {
    this.deleteModalDossier = null;
    this.deleteInProgress = false;
  }

  confirmDeleteDossier(): void {
    if (!this.deleteModalDossier?.id || this.deleteInProgress) return;
    this.deleteInProgress = true;
    this.dossierService.softDelete(this.deleteModalDossier.id).subscribe({
      next: () => {
        this.closeDeleteDossierModal();
        this.loadData();
        this.loadReferenceDataAndKpis();
      },
      error: (err) => {
        console.error('Erreur lors de la suppression logique du dossier', err);
        this.deleteInProgress = false;
      }
    });
  }

  restoreDossier(dossier: DossierModel, event: Event): void {
    event.stopPropagation();
    if (!dossier.id || !this.canManageDeletion) return;
    this.dossierService.restore(dossier.id).subscribe({
      next: () => {
        this.loadData();
        this.loadReferenceDataAndKpis();
      },
      error: (err) => console.error('Erreur lors de la restauration du dossier', err)
    });
  }

  nviagteToDossierForm() {
    this.router.navigateByUrl('/home/dossier-form');
  }

  navigateToDossierDetail(id: string) {
    this.navigationService.navigateToDossierDetails(id);
  }
}

