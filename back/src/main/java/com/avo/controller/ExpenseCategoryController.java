package com.avo.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.avo.entities.ExpenseCategory;
import com.avo.repositories.ExpenseCategoryRepository;

@RestController
@RequestMapping("/api/expense-categories")
public class ExpenseCategoryController {

    private final ExpenseCategoryRepository repository;

    public ExpenseCategoryController(ExpenseCategoryRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public ResponseEntity<List<ExpenseCategory>> findAll(@RequestParam(required = false, defaultValue = "false") boolean activeOnly) {
        return ResponseEntity.ok(activeOnly
                ? repository.findByActifTrueOrderByDisplayOrderAscLabelAsc()
                : repository.findAllByOrderByDisplayOrderAscLabelAsc());
    }

    @PostMapping
    public ResponseEntity<ExpenseCategory> create(@RequestBody ExpenseCategory body) {
        if (body.getCode() == null || body.getCode().isBlank()) {
            throw new IllegalArgumentException("Le code de la catégorie est obligatoire.");
        }
        if (body.getLabel() == null || body.getLabel().isBlank()) {
            throw new IllegalArgumentException("Le libellé de la catégorie est obligatoire.");
        }
        String normalizedCode = body.getCode().trim().toUpperCase().replaceAll("\\s+", "_");
        if (repository.findByCodeIgnoreCase(normalizedCode).isPresent()) {
            throw new IllegalArgumentException("Une catégorie avec le code '" + normalizedCode + "' existe déjà.");
        }
        body.setId(null);
        body.setCode(normalizedCode);
        return ResponseEntity.ok(repository.save(body));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ExpenseCategory> update(@PathVariable Long id, @RequestBody ExpenseCategory body) {
        ExpenseCategory existing = repository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Catégorie introuvable : " + id));
        if (body.getCode() != null && !body.getCode().isBlank()) {
            String normalizedCode = body.getCode().trim().toUpperCase().replaceAll("\\s+", "_");
            repository.findByCodeIgnoreCase(normalizedCode).ifPresent(other -> {
                if (!other.getId().equals(id)) {
                    throw new IllegalArgumentException("Une catégorie avec le code '" + normalizedCode + "' existe déjà.");
                }
            });
            existing.setCode(normalizedCode);
        }
        if (body.getLabel() != null && !body.getLabel().isBlank()) {
            existing.setLabel(body.getLabel().trim());
        }
        existing.setDescription(body.getDescription());
        if (body.getDefaultVatApplicable() != null) {
            existing.setDefaultVatApplicable(body.getDefaultVatApplicable());
        }
        existing.setDefaultUnitAmount(body.getDefaultUnitAmount());
        if (body.getActif() != null) {
            existing.setActif(body.getActif());
        }
        if (body.getDisplayOrder() != null) {
            existing.setDisplayOrder(body.getDisplayOrder());
        }
        return ResponseEntity.ok(repository.save(existing));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        repository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
