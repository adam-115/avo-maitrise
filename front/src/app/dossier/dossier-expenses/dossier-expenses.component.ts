import { Component, Input, OnChanges, OnInit, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { DossierExpense, DossierExpenseService, EXPENSE_CATEGORIES } from '../../services/dossier-expense.service';
import { ExpenseCategory, ExpenseCategoryService } from '../../services/expense-category.service';
import { User } from '../../appTypes';
import { UserService } from '../../services/user.service';
import { AlertService } from '../../services/alert-service';
import { CabinetProfileService } from '../../services/cabinet-profile.service';
import { KeycloakService } from '../../services/keycloak.service';

@Component({
  selector: 'app-dossier-expenses',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './dossier-expenses.component.html'
})
export class DossierExpensesComponent implements OnInit, OnChanges {
  @Input() dossierId: any;
  @Input() selectedDossier: any;
  @Input() userId: string = '';
  @Input() users: User[] = [];

  private readonly expenseService = inject(DossierExpenseService);
  private readonly expenseCategoryService = inject(ExpenseCategoryService);
  private readonly userService = inject(UserService);
  private readonly alertService = inject(AlertService);
  private readonly cabinetProfileService = inject(CabinetProfileService);
  private readonly keycloakService = inject(KeycloakService);
  private readonly route = inject(ActivatedRoute);

  expenses: DossierExpense[] = [];
  isLoading = false;
  isSaving = false;
  currencySymbol = '€';
  categories: ExpenseCategory[] = EXPENSE_CATEGORIES.map(c => ({ ...c, actif: true }));

  // Modal state
  showModal = false;
  showInvoiceDisplaySection = false;
  isEditMode = false;
  editingId: number | null = null;
  pendingReceiptFile: File | null = null;
  existingReceiptFileName: string | null = null;

  form: DossierExpense = this.createEmptyForm();

  ngOnInit(): void {
    this.loadCurrency();
    this.expenseCategoryService.getAll(true).subscribe({
      next: (list) => {
        if (list && list.length > 0) {
          this.categories = list;
        }
      },
      error: () => {}
    });
    if (!this.users || this.users.length === 0) {
      this.userService.findAll().subscribe({
        next: (res: any) => {
          this.users = Array.isArray(res) ? res : (res?.content || []);
        }
      });
    }
    const routeDossierId = this.route.parent?.snapshot.paramMap.get('id');
    if (!this.dossierId && routeDossierId) {
      this.dossierId = Number(routeDossierId);
    }
    if (this.dossierId) {
      this.loadExpenses();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['dossierId'] && this.dossierId) {
      this.loadExpenses();
    }
  }

  private loadCurrency(): void {
    this.cabinetProfileService.getProfile().subscribe({
      next: (p) => {
        if (p?.currency === 'EUR') this.currencySymbol = '€';
        else if (p?.currency === 'USD') this.currencySymbol = '$';
        else if (p?.currency) this.currencySymbol = p.currency;
      }
    });
  }

  loadExpenses(): void {
    const id = Number(this.dossierId);
    if (!id) return;
    this.isLoading = true;
    this.expenseService.getByDossier(id).subscribe({
      next: (list) => {
        this.expenses = list || [];
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error loading expenses', err);
        this.isLoading = false;
      }
    });
  }

  private getCurrentUserInfo(): { id: string; name: string } {
    const username = this.keycloakService.getUsername() || '';
    const matched = this.users.find(u =>
      (this.userId && String(u.id) === String(this.userId)) ||
      (username && u.username?.toLowerCase() === username.toLowerCase())
    );
    if (matched) {
      const name = `${matched.firstName || ''} ${matched.lastName || ''}`.trim() || matched.username || matched.email || '';
      return { id: String(matched.id), name };
    }
    return { id: this.userId || '', name: username };
  }

  private createEmptyForm(): DossierExpense {
    const today = new Date().toISOString().split('T')[0];
    const current = this.getCurrentUserInfo();
    return {
      dossierId: Number(this.dossierId) || 0,
      expenseDate: today,
      category: 'DEPLACEMENT',
      description: '',
      quantity: 1,
      unitAmount: 0,
      vatApplicable: true,
      billable: true,
      paidByType: 'LAWYER',
      paidByUserId: current.id || null,
      paidByUserName: current.name || null,
      invoiceTitle: null,
      invoiceDescription: null,
      showCategoryOnInvoice: true,
      showDescriptionOnInvoice: true,
      showQuantityOnInvoice: true
    };
  }

  openAddModal(): void {
    this.isEditMode = false;
    this.editingId = null;
    this.pendingReceiptFile = null;
    this.existingReceiptFileName = null;
    this.showInvoiceDisplaySection = false;
    this.form = this.createEmptyForm();
    this.showModal = true;
  }

  openEditModal(exp: DossierExpense): void {
    if (exp.invoiceId) {
      this.alertService.displayMessage('Information', 'Cette note de frais est déjà incluse dans une facture et ne peut plus être modifiée.', 'info');
      return;
    }
    this.isEditMode = true;
    this.editingId = exp.id || null;
    this.pendingReceiptFile = null;
    this.existingReceiptFileName = exp.receiptFileName || null;
    this.showInvoiceDisplaySection = !!(exp.invoiceTitle || exp.invoiceDescription || exp.showCategoryOnInvoice === false || exp.showDescriptionOnInvoice === false || exp.showQuantityOnInvoice === false);
    this.form = {
      ...exp,
      showCategoryOnInvoice: exp.showCategoryOnInvoice !== false,
      showDescriptionOnInvoice: exp.showDescriptionOnInvoice !== false,
      showQuantityOnInvoice: exp.showQuantityOnInvoice !== false
    };
    this.showModal = true;
  }

  closeModal(): void {
    this.showModal = false;
    this.pendingReceiptFile = null;
  }

  onCategoryChange(code: string): void {
    const cat = this.categories.find(c => c.code === code);
    if (cat && !this.isEditMode) {
      this.form.vatApplicable = cat.defaultVatApplicable !== false;
      if (cat.defaultUnitAmount != null && Number(cat.defaultUnitAmount) > 0) {
        this.form.unitAmount = Number(cat.defaultUnitAmount);
      }
      if (!this.form.description?.trim() && cat.description) {
        this.form.description = cat.description;
      }
    }
  }

  onPaidByUserChange(selectedUserId: string): void {
    const u = this.users.find(x => String(x.id) === String(selectedUserId));
    if (u) {
      this.form.paidByUserId = String(u.id);
      this.form.paidByUserName = `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.username || u.email || '';
    } else {
      this.form.paidByUserId = selectedUserId || null;
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.pendingReceiptFile = input.files[0];
    }
  }

  get computedFormTotal(): number {
    return (Number(this.form.quantity) || 0) * (Number(this.form.unitAmount) || 0);
  }

  saveExpense(): void {
    if (!this.form.description?.trim()) {
      this.alertService.displayMessage('Validation', 'Veuillez saisir une description pour la note de frais.', 'warning');
      return;
    }
    if (this.form.paidByType === 'LAWYER' && !this.form.paidByUserName && this.form.paidByUserId) {
      this.onPaidByUserChange(this.form.paidByUserId);
    }

    this.isSaving = true;
    const payload: DossierExpense = {
      ...this.form,
      dossierId: Number(this.dossierId),
      description: this.form.description.trim()
    };

    const req$ = this.isEditMode && this.editingId
      ? this.expenseService.update(this.editingId, payload)
      : this.expenseService.create(payload);

    req$.subscribe({
      next: (saved) => {
        if (this.pendingReceiptFile && saved.id) {
          this.expenseService.uploadReceipt(saved.id, this.pendingReceiptFile).subscribe({
            next: () => {
              this.isSaving = false;
              this.showModal = false;
              this.alertService.success('Note de frais et justificatif enregistrés.');
              this.loadExpenses();
            },
            error: (err) => {
              console.error('Error uploading receipt', err);
              this.isSaving = false;
              this.showModal = false;
              this.alertService.displayMessage('Erreur', 'Note de frais enregistrée, mais erreur lors de l\'upload du justificatif.', 'error');
              this.loadExpenses();
            }
          });
        } else {
          this.isSaving = false;
          this.showModal = false;
          this.alertService.success(this.isEditMode ? 'Note de frais mise à jour.' : 'Note de frais ajoutée.');
          this.loadExpenses();
        }
      },
      error: (err) => {
        console.error('Error saving expense', err);
        this.isSaving = false;
        this.alertService.displayMessage('Erreur', err?.error?.message || 'Erreur lors de l\'enregistrement de la note de frais.', 'error');
      }
    });
  }

  deleteExpense(exp: DossierExpense): void {
    if (!exp.id) return;
    if (exp.invoiceId) {
      this.alertService.displayMessage('Information', 'Impossible de supprimer une note de frais déjà incluse dans une facture.', 'info');
      return;
    }
    if (!confirm(`Supprimer la note de frais "${exp.description}" ?`)) return;

    this.expenseService.delete(exp.id).subscribe({
      next: () => {
        this.alertService.success('Note de frais supprimée.');
        this.loadExpenses();
      },
      error: (err) => {
        console.error('Error deleting expense', err);
        this.alertService.displayMessage('Erreur', err?.error?.message || 'Erreur lors de la suppression.', 'error');
      }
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

  downloadReceipt(exp: DossierExpense): void {
    if (!exp.id || !exp.hasReceipt) return;
    this.expenseService.downloadReceipt(exp.id, false).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = exp.receiptFileName || `justificatif-${exp.id}`;
        a.click();
        window.URL.revokeObjectURL(url);
      },
      error: () => this.alertService.displayMessage('Erreur', 'Impossible de télécharger le justificatif.', 'error')
    });
  }

  getCategoryLabel(code?: string): string {
    return this.expenseService.getCategoryLabel(code);
  }

  get totalAll(): number {
    return this.expenses.reduce((sum, e) => sum + (Number(e.totalAmount) || 0), 0);
  }

  get totalUnbilled(): number {
    return this.expenses
      .filter(e => e.billable && !e.invoiceId && e.status === 'A_FACTURE')
      .reduce((sum, e) => sum + (Number(e.totalAmount) || 0), 0);
  }

  get totalBilled(): number {
    return this.expenses
      .filter(e => !!e.invoiceId)
      .reduce((sum, e) => sum + (Number(e.totalAmount) || 0), 0);
  }

  get totalToReimburse(): number {
    return this.expenses
      .filter(e => e.paidByType === 'LAWYER' && (e.reimbursementStatus === 'PENDING_APPROVAL' || e.reimbursementStatus === 'APPROVED' || e.reimbursementStatus === 'TO_REIMBURSE'))
      .reduce((sum, e) => sum + (Number(e.totalAmount) || 0), 0);
  }

  getUserDisplayName(u: User): string {
    return `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.username || u.email || String(u.id);
  }
}
