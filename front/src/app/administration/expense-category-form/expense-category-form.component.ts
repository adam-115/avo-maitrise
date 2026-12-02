import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { ExpenseCategory, ExpenseCategoryService } from '../../services/expense-category.service';
import { AlertService } from '../../services/alert-service';
import { CabinetProfileService } from '../../services/cabinet-profile.service';

@Component({
  selector: 'app-expense-category-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './expense-category-form.component.html'
})
export class ExpenseCategoryFormComponent implements OnInit {
  private readonly categoryService = inject(ExpenseCategoryService);
  private readonly alertService = inject(AlertService);
  private readonly cabinetProfileService = inject(CabinetProfileService);
  private readonly router = inject(Router);

  categories = signal<ExpenseCategory[]>([]);
  isLoading = signal<boolean>(false);
  isSaving = signal<boolean>(false);
  currencySymbol = signal<string>('€');
  searchTerm = '';

  isEditMode = false;
  editingId: number | null = null;

  form: ExpenseCategory = this.emptyForm();

  ngOnInit(): void {
    this.cabinetProfileService.getProfile().subscribe({
      next: p => {
        if (p?.currency === 'EUR') this.currencySymbol.set('€');
        else if (p?.currency === 'USD') this.currencySymbol.set('$');
        else if (p?.currency) this.currencySymbol.set(p.currency);
      }
    });
    this.loadCategories();
  }

  private emptyForm(): ExpenseCategory {
    return {
      code: '',
      label: '',
      description: '',
      defaultVatApplicable: true,
      defaultUnitAmount: null,
      actif: true,
      displayOrder: this.categories().length + 1
    };
  }

  loadCategories(): void {
    this.isLoading.set(true);
    this.categoryService.getAll(false).subscribe({
      next: list => {
        this.categories.set(list || []);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.alertService.displayMessage('Erreur', 'Impossible de charger les catégories de frais.', 'error');
      }
    });
  }

  get filteredCategories(): ExpenseCategory[] {
    const q = this.searchTerm.toLowerCase().trim();
    const list = this.categories();
    if (!q) return list;
    return list.filter(c =>
      c.code.toLowerCase().includes(q) ||
      c.label.toLowerCase().includes(q) ||
      (c.description && c.description.toLowerCase().includes(q))
    );
  }

  startEdit(cat: ExpenseCategory): void {
    this.isEditMode = true;
    this.editingId = cat.id || null;
    this.form = { ...cat };
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  resetForm(): void {
    this.isEditMode = false;
    this.editingId = null;
    this.form = this.emptyForm();
  }

  save(): void {
    if (!this.form.code?.trim() || !this.form.label?.trim()) {
      this.alertService.displayMessage('Validation', 'Le code et le libellé sont obligatoires.', 'warning');
      return;
    }
    this.isSaving.set(true);
    const payload: ExpenseCategory = {
      ...this.form,
      code: this.form.code.trim().toUpperCase().replace(/\s+/g, '_'),
      label: this.form.label.trim(),
      description: this.form.description?.trim() || null
    };

    const req$ = this.isEditMode && this.editingId
      ? this.categoryService.update(this.editingId, payload)
      : this.categoryService.create(payload);

    req$.subscribe({
      next: () => {
        this.isSaving.set(false);
        this.alertService.success(this.isEditMode ? 'Catégorie mise à jour.' : 'Catégorie ajoutée.');
        this.resetForm();
        this.loadCategories();
      },
      error: err => {
        this.isSaving.set(false);
        this.alertService.displayMessage('Erreur', err?.error?.message || 'Erreur lors de l\'enregistrement.', 'error');
      }
    });
  }

  toggleActive(cat: ExpenseCategory): void {
    if (!cat.id) return;
    this.categoryService.update(cat.id, { ...cat, actif: !cat.actif }).subscribe({
      next: () => {
        this.alertService.success(cat.actif ? 'Catégorie désactivée.' : 'Catégorie activée.');
        this.loadCategories();
      },
      error: () => this.alertService.displayMessage('Erreur', 'Impossible de modifier le statut.', 'error')
    });
  }

  deleteCategory(cat: ExpenseCategory): void {
    if (!cat.id) return;
    if (!confirm(`Supprimer définitivement la catégorie "${cat.label}" ?`)) return;
    this.categoryService.delete(cat.id).subscribe({
      next: () => {
        this.alertService.success('Catégorie supprimée.');
        this.loadCategories();
      },
      error: () => this.alertService.displayMessage('Erreur', 'Impossible de supprimer cette catégorie.', 'error')
    });
  }

  goBack(): void {
    this.router.navigate(['/home/administration/preferences']);
  }
}
