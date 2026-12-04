import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { DossierExpense, DossierExpenseService, ExpenseWorkflowStatus } from '../../../../services/dossier-expense.service';
import { UserService } from '../../../../services/user.service';
import { AlertService } from '../../../../services/alert-service';
import { CabinetProfileService } from '../../../../services/cabinet-profile.service';
import { User } from '../../../../appTypes';

interface LawyerSummary {
  userId: string;
  userName: string;
  pendingCount: number;
  pendingAmount: number;
  approvedCount: number;
  approvedAmount: number;
  reimbursedAmount: number;
  reimbursableIds: number[];
}

interface DecisionModalState {
  mode: 'SINGLE' | 'BULK';
  targetStatus: ExpenseWorkflowStatus;
  expense?: DossierExpense;
  bulkIds?: number[];
  title: string;
  subtitle: string;
  commentRequired: boolean;
  placeholder: string;
  comment: string;
}

@Component({
  selector: 'app-expense-reimbursements',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './expense-reimbursements.component.html'
})
export class ExpenseReimbursementsComponent implements OnInit {
  private readonly expenseService = inject(DossierExpenseService);
  private readonly userService = inject(UserService);
  private readonly alertService = inject(AlertService);
  private readonly cabinetProfileService = inject(CabinetProfileService);

  expenses = signal<DossierExpense[]>([]);
  users = signal<User[]>([]);
  isLoading = signal<boolean>(false);
  isSubmittingDecision = signal<boolean>(false);
  currencySymbol = signal<string>('€');

  // Filters
  selectedUserId = signal<string>('ALL');
  selectedStatus = signal<string>('ALL');
  startDate = signal<string>('');
  endDate = signal<string>('');

  // Sorting
  sortColumn = signal<'date' | 'lawyer' | 'dossier' | 'category' | 'amount' | 'receipt' | 'status'>('date');
  sortDirection = signal<'asc' | 'desc'>('desc');

  sortedExpenses = computed<DossierExpense[]>(() => {
    const col = this.sortColumn();
    const dir = this.sortDirection() === 'asc' ? 1 : -1;
    const statusLabel = (st?: string): string => {
      if (st === 'REIMBURSED') return 'remboursée';
      if (st === 'APPROVED') return 'acceptée · à rembourser';
      if (st === 'REJECTED') return 'refusée';
      return 'en attente validation';
    };

    return [...this.expenses()].sort((a, b) => {
      let cmp = 0;
      switch (col) {
        case 'date':
          cmp = (a.expenseDate || '').localeCompare(b.expenseDate || '');
          break;
        case 'lawyer':
          cmp = (a.paidByUserName || '').toLowerCase().localeCompare((b.paidByUserName || '').toLowerCase(), 'fr');
          break;
        case 'dossier': {
          const da = `${a.dossierReference || ('dossier #' + (a.dossierId ?? ''))} ${a.dossierTitre || ''}`.toLowerCase();
          const db = `${b.dossierReference || ('dossier #' + (b.dossierId ?? ''))} ${b.dossierTitre || ''}`.toLowerCase();
          cmp = da.localeCompare(db, 'fr');
          break;
        }
        case 'category': {
          const ca = `${this.getCategoryLabel(a.category)} ${a.description || ''}`.toLowerCase();
          const cb = `${this.getCategoryLabel(b.category)} ${b.description || ''}`.toLowerCase();
          cmp = ca.localeCompare(cb, 'fr');
          break;
        }
        case 'amount':
          cmp = (Number(a.totalAmount) || 0) - (Number(b.totalAmount) || 0);
          break;
        case 'receipt':
          cmp = (a.hasReceipt ? 1 : 0) - (b.hasReceipt ? 1 : 0);
          break;
        case 'status': {
          const sa = `${statusLabel(a.reimbursementStatus)} ${a.workflowComment || ''}`.toLowerCase();
          const sb = `${statusLabel(b.reimbursementStatus)} ${b.workflowComment || ''}`.toLowerCase();
          cmp = sa.localeCompare(sb, 'fr');
          break;
        }
      }
      if (cmp === 0) {
        return ((a.id ?? 0) - (b.id ?? 0)) * dir;
      }
      return cmp * dir;
    });
  });

  sortBy(column: 'date' | 'lawyer' | 'dossier' | 'category' | 'amount' | 'receipt' | 'status'): void {
    if (this.sortColumn() === column) {
      this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortColumn.set(column);
      this.sortDirection.set(column === 'date' || column === 'amount' || column === 'receipt' ? 'desc' : 'asc');
    }
  }

  // Bulk selection
  selectedIds = signal<Set<number>>(new Set());

  // Decision modal
  decisionModal = signal<DecisionModalState | null>(null);

  lawyerSummaries = computed<LawyerSummary[]>(() => {
    const map = new Map<string, LawyerSummary>();
    for (const exp of this.expenses()) {
      const key = exp.paidByUserId || exp.paidByUserName || 'UNKNOWN';
      const name = exp.paidByUserName || 'Avocat non précisé';
      if (!map.has(key)) {
        map.set(key, {
          userId: key,
          userName: name,
          pendingCount: 0,
          pendingAmount: 0,
          approvedCount: 0,
          approvedAmount: 0,
          reimbursedAmount: 0,
          reimbursableIds: []
        });
      }
      const bucket = map.get(key)!;
      const amt = Number(exp.totalAmount) || 0;
      const st = exp.reimbursementStatus || 'PENDING_APPROVAL';
      if (st === 'REIMBURSED') {
        bucket.reimbursedAmount += amt;
      } else if (st === 'APPROVED') {
        bucket.approvedCount += 1;
        bucket.approvedAmount += amt;
        if (exp.id) bucket.reimbursableIds.push(exp.id);
      } else if (st === 'PENDING_APPROVAL' || st === 'TO_REIMBURSE') {
        bucket.pendingCount += 1;
        bucket.pendingAmount += amt;
      }
    }
    return Array.from(map.values()).sort((a, b) => (b.approvedAmount + b.pendingAmount) - (a.approvedAmount + a.pendingAmount));
  });

  totalPending = computed(() =>
    this.expenses()
      .filter(e => e.reimbursementStatus === 'PENDING_APPROVAL' || e.reimbursementStatus === 'TO_REIMBURSE')
      .reduce((s, e) => s + (Number(e.totalAmount) || 0), 0)
  );

  totalApproved = computed(() =>
    this.expenses()
      .filter(e => e.reimbursementStatus === 'APPROVED')
      .reduce((s, e) => s + (Number(e.totalAmount) || 0), 0)
  );

  totalReimbursed = computed(() =>
    this.expenses()
      .filter(e => e.reimbursementStatus === 'REIMBURSED')
      .reduce((s, e) => s + (Number(e.totalAmount) || 0), 0)
  );

  ngOnInit(): void {
    this.loadCurrency();
    this.userService.findAll().subscribe({
      next: (res: any) => {
        this.users.set(Array.isArray(res) ? res : (res?.content || []));
      }
    });
    this.loadExpenses();
  }

  private loadCurrency(): void {
    this.cabinetProfileService.getProfile().subscribe({
      next: (p) => {
        if (p?.currency === 'EUR') this.currencySymbol.set('€');
        else if (p?.currency === 'USD') this.currencySymbol.set('$');
        else if (p?.currency) this.currencySymbol.set(p.currency);
      }
    });
  }

  loadExpenses(): void {
    this.isLoading.set(true);
    this.selectedIds.set(new Set());
    this.expenseService.getForReimbursement({
      paidByType: 'LAWYER',
      paidByUserId: this.selectedUserId() !== 'ALL' ? this.selectedUserId() : undefined,
      reimbursementStatus: this.selectedStatus() !== 'ALL' ? this.selectedStatus() : undefined,
      startDate: this.startDate() || undefined,
      endDate: this.endDate() || undefined
    }).subscribe({
      next: (list) => {
        this.expenses.set(list || []);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Error loading reimbursements', err);
        this.isLoading.set(false);
      }
    });
  }

  resetFilters(): void {
    this.selectedUserId.set('ALL');
    this.selectedStatus.set('ALL');
    this.startDate.set('');
    this.endDate.set('');
    this.loadExpenses();
  }

  toggleSelection(id?: number): void {
    if (!id) return;
    const next = new Set(this.selectedIds());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.selectedIds.set(next);
  }

  openSingleDecision(exp: DossierExpense, targetStatus: ExpenseWorkflowStatus): void {
    const map: Record<string, { title: string; subtitle: string; required: boolean; placeholder: string }> = {
      APPROVED: {
        title: 'Accepter la note de frais',
        subtitle: `${exp.paidByUserName || 'Avocat'} · ${exp.description} (${exp.totalAmount} ${this.currencySymbol()})`,
        required: false,
        placeholder: 'Commentaire optionnel (ex. Justificatif conforme, validé pour paiement)...'
      },
      REJECTED: {
        title: 'Refuser la note de frais',
        subtitle: `${exp.paidByUserName || 'Avocat'} · ${exp.description} (${exp.totalAmount} ${this.currencySymbol()})`,
        required: true,
        placeholder: 'Motif obligatoire (ex. Justificatif manquant ou illisible, montant non conforme)...'
      },
      REIMBURSED: {
        title: 'Marquer comme remboursée',
        subtitle: `${exp.paidByUserName || 'Avocat'} · ${exp.description} (${exp.totalAmount} ${this.currencySymbol()})`,
        required: false,
        placeholder: 'Référence de règlement optionnelle (ex. Virement SEPA du 02/12/2026)...'
      },
      PENDING_APPROVAL: {
        title: 'Réouvrir en attente de validation',
        subtitle: `${exp.paidByUserName || 'Avocat'} · ${exp.description}`,
        required: false,
        placeholder: 'Commentaire optionnel...'
      }
    };
    const cfg = map[targetStatus] || map['APPROVED'];
    this.decisionModal.set({
      mode: 'SINGLE',
      targetStatus,
      expense: exp,
      title: cfg.title,
      subtitle: cfg.subtitle,
      commentRequired: cfg.required,
      placeholder: cfg.placeholder,
      comment: ''
    });
  }

  openBulkReimburse(ids: number[], label: string): void {
    if (!ids.length) return;
    this.decisionModal.set({
      mode: 'BULK',
      targetStatus: 'REIMBURSED',
      bulkIds: ids,
      title: 'Remboursement groupé',
      subtitle: `${ids.length} note(s) de frais — ${label}`,
      commentRequired: false,
      placeholder: 'Référence de virement ou commentaire optionnel (ex. Virement SEPA mensuel)...',
      comment: ''
    });
  }

  closeDecisionModal(): void {
    this.decisionModal.set(null);
  }

  submitDecision(): void {
    const modal = this.decisionModal();
    if (!modal || this.isSubmittingDecision()) return;
    if (modal.commentRequired && !modal.comment.trim()) {
      this.alertService.displayMessage('Motif requis', 'Veuillez indiquer un motif pour refuser cette note de frais.', 'warning');
      return;
    }

    this.isSubmittingDecision.set(true);
    if (modal.mode === 'SINGLE' && modal.expense?.id) {
      this.expenseService.updateReimbursement(modal.expense.id, modal.targetStatus, modal.comment).subscribe({
        next: () => {
          this.isSubmittingDecision.set(false);
          this.decisionModal.set(null);
          this.alertService.success('Statut de la note de frais mis à jour.');
          this.loadExpenses();
        },
        error: (err) => {
          this.isSubmittingDecision.set(false);
          this.alertService.displayMessage('Erreur', err?.error?.message || 'Erreur lors de la mise à jour.', 'error');
        }
      });
    } else if (modal.mode === 'BULK' && modal.bulkIds?.length) {
      this.expenseService.bulkReimburse(modal.bulkIds, modal.comment).subscribe({
        next: () => {
          this.isSubmittingDecision.set(false);
          this.decisionModal.set(null);
          this.alertService.success(`${modal.bulkIds!.length} note(s) de frais marquée(s) comme remboursée(s).`);
          this.loadExpenses();
        },
        error: (err) => {
          this.isSubmittingDecision.set(false);
          this.alertService.displayMessage('Erreur', err?.error?.message || 'Erreur lors du remboursement groupé.', 'error');
        }
      });
    }
  }

  reimburseLawyerApproved(summary: LawyerSummary): void {
    this.openBulkReimburse(
      summary.reimbursableIds,
      `${summary.userName} (${summary.approvedAmount.toFixed(2)} ${this.currencySymbol()})`
    );
  }

  reimburseSelected(): void {
    const ids = Array.from(this.selectedIds());
    this.openBulkReimburse(ids, 'Sélection manuelle');
  }

  previewReceipt(exp: DossierExpense): void {
    if (!exp.id || !exp.hasReceipt) return;
    this.expenseService.downloadReceipt(exp.id, true).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank');
      },
      error: () => this.alertService.displayMessage('Erreur', 'Impossible d\'ouvrir le justificatif.', 'error')
    });
  }

  getCategoryLabel(code?: string): string {
    return this.expenseService.getCategoryLabel(code);
  }

  getUserDisplayName(u: User): string {
    return `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.username || u.email || String(u.id);
  }
}
