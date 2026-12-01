import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { DossierExpense, DossierExpenseService } from '../../../../services/dossier-expense.service';
import { UserService } from '../../../../services/user.service';
import { AlertService } from '../../../../services/alert-service';
import { CabinetProfileService } from '../../../../services/cabinet-profile.service';
import { User } from '../../../../appTypes';

interface LawyerSummary {
  userId: string;
  userName: string;
  toReimburseCount: number;
  toReimburseAmount: number;
  reimbursedAmount: number;
  toReimburseIds: number[];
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
  currencySymbol = signal<string>('€');

  // Filters
  selectedUserId = signal<string>('ALL');
  selectedStatus = signal<string>('ALL'); // ALL | TO_REIMBURSE | REIMBURSED
  startDate = signal<string>('');
  endDate = signal<string>('');

  // Bulk selection
  selectedIds = signal<Set<number>>(new Set());

  lawyerSummaries = computed<LawyerSummary[]>(() => {
    const map = new Map<string, LawyerSummary>();
    for (const exp of this.expenses()) {
      const key = exp.paidByUserId || exp.paidByUserName || 'UNKNOWN';
      const name = exp.paidByUserName || 'Avocat non précisé';
      if (!map.has(key)) {
        map.set(key, {
          userId: key,
          userName: name,
          toReimburseCount: 0,
          toReimburseAmount: 0,
          reimbursedAmount: 0,
          toReimburseIds: []
        });
      }
      const bucket = map.get(key)!;
      const amt = Number(exp.totalAmount) || 0;
      if (exp.reimbursementStatus === 'REIMBURSED') {
        bucket.reimbursedAmount += amt;
      } else {
        bucket.toReimburseCount += 1;
        bucket.toReimburseAmount += amt;
        if (exp.id) bucket.toReimburseIds.push(exp.id);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.toReimburseAmount - a.toReimburseAmount);
  });

  totalToReimburse = computed(() =>
    this.expenses()
      .filter(e => e.reimbursementStatus === 'TO_REIMBURSE')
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

  toggleReimbursement(exp: DossierExpense): void {
    if (!exp.id) return;
    const nextStatus = exp.reimbursementStatus === 'REIMBURSED' ? 'TO_REIMBURSE' : 'REIMBURSED';
    this.expenseService.updateReimbursement(exp.id, nextStatus).subscribe({
      next: () => {
        this.alertService.success(nextStatus === 'REIMBURSED' ? 'Note de frais marquée comme remboursée.' : 'Statut remis à "À rembourser".');
        this.loadExpenses();
      },
      error: () => this.alertService.displayMessage('Erreur', 'Erreur lors de la mise à jour du remboursement.', 'error')
    });
  }

  reimburseLawyerAll(summary: LawyerSummary): void {
    if (!summary.toReimburseIds.length) return;
    if (!confirm(`Marquer ${summary.toReimburseIds.length} note(s) de frais (${summary.toReimburseAmount.toFixed(2)} ${this.currencySymbol()}) de ${summary.userName} comme remboursées ?`)) {
      return;
    }
    this.expenseService.bulkReimburse(summary.toReimburseIds).subscribe({
      next: () => {
        this.alertService.success(`Notes de frais de ${summary.userName} marquées comme remboursées.`);
        this.loadExpenses();
      },
      error: () => this.alertService.displayMessage('Erreur', 'Erreur lors du remboursement groupé.', 'error')
    });
  }

  reimburseSelected(): void {
    const ids = Array.from(this.selectedIds());
    if (!ids.length) return;
    if (!confirm(`Marquer ${ids.length} note(s) de frais sélectionnée(s) comme remboursées ?`)) return;
    this.expenseService.bulkReimburse(ids).subscribe({
      next: () => {
        this.alertService.success(`${ids.length} note(s) de frais marquée(s) comme remboursée(s).`);
        this.loadExpenses();
      },
      error: () => this.alertService.displayMessage('Erreur', 'Erreur lors du remboursement groupé.', 'error')
    });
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
