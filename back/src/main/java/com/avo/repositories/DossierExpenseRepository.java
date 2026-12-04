package com.avo.repositories;

import java.time.LocalDate;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.avo.entities.DossierExpense;
import com.avo.entities.InvoiceDossierServiceStatusEnum;

@Repository
public interface DossierExpenseRepository extends JpaRepository<DossierExpense, Long> {
    List<DossierExpense> findByDossierIdOrderByExpenseDateDescIdDesc(Long dossierId);

    @Query("SELECT e FROM DossierExpense e WHERE e.dossier.id = :dossierId AND e.status = :status " +
           "AND e.billable = true AND (e.reimbursementStatus IS NULL OR e.reimbursementStatus <> 'REJECTED') " +
           "ORDER BY e.expenseDate DESC, e.id DESC")
    List<DossierExpense> findByDossierIdAndStatusAndBillableTrueOrderByExpenseDateDescIdDesc(
            @Param("dossierId") Long dossierId, @Param("status") InvoiceDossierServiceStatusEnum status);

    List<DossierExpense> findByInvoiceIdOrderByExpenseDateAscIdAsc(Long invoiceId);

    @Query("SELECT e FROM DossierExpense e WHERE e.invoice.id = :invoiceId " +
           "ORDER BY COALESCE(e.displayOrder, 2147483647) ASC, e.expenseDate ASC, e.id ASC")
    List<DossierExpense> findByInvoiceIdOrdered(@Param("invoiceId") Long invoiceId);

    @Query("SELECT e FROM DossierExpense e LEFT JOIN FETCH e.dossier d LEFT JOIN FETCH e.invoice i " +
           "WHERE (:paidByType IS NULL OR e.paidByType = :paidByType) " +
           "AND (:paidByUserId IS NULL OR e.paidByUserId = :paidByUserId) " +
           "AND (:reimbursementStatus IS NULL OR e.reimbursementStatus = :reimbursementStatus) " +
           "AND (:startDate IS NULL OR e.expenseDate >= :startDate) " +
           "AND (:endDate IS NULL OR e.expenseDate <= :endDate) " +
           "ORDER BY e.expenseDate DESC, e.id DESC")
    List<DossierExpense> findForReimbursement(@Param("paidByType") String paidByType,
                                              @Param("paidByUserId") String paidByUserId,
                                              @Param("reimbursementStatus") String reimbursementStatus,
                                              @Param("startDate") LocalDate startDate,
                                              @Param("endDate") LocalDate endDate);
}
