package com.avo.repositories;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.avo.entities.ExpenseCategory;

@Repository
public interface ExpenseCategoryRepository extends JpaRepository<ExpenseCategory, Long> {
    List<ExpenseCategory> findAllByOrderByDisplayOrderAscLabelAsc();
    List<ExpenseCategory> findByActifTrueOrderByDisplayOrderAscLabelAsc();
    Optional<ExpenseCategory> findByCodeIgnoreCase(String code);
}
