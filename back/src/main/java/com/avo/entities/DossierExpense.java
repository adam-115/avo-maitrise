package com.avo.entities;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.Date;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.ToString;

@Entity
@Table(name = "dossier_expense")
@Data
public class DossierExpense {

    public DossierExpense() {}

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "dossier_id", nullable = false)
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private Dossier dossier;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "invoice_id")
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private Invoice invoice;

    @Column(name = "expense_date", nullable = false)
    private LocalDate expenseDate = LocalDate.now();

    @Column(name = "category", nullable = false, length = 40)
    private String category = "AUTRE";

    @Column(name = "description", nullable = false, length = 500)
    private String description;

    @Column(name = "quantity", nullable = false, precision = 10, scale = 2)
    private BigDecimal quantity = BigDecimal.ONE;

    @Column(name = "unit_amount", nullable = false, precision = 18, scale = 2)
    private BigDecimal unitAmount = BigDecimal.ZERO;

    @Column(name = "total_amount", nullable = false, precision = 18, scale = 2)
    private BigDecimal totalAmount = BigDecimal.ZERO;

    /**
     * true = frais taxable soumis à la TVA (photocopies, déplacement, parking...) ;
     * false = débours pur (huissier, greffe...) facturé à 0% TVA.
     */
    @Column(name = "vat_applicable", nullable = false)
    private Boolean vatApplicable = true;

    /**
     * true = refacturable au client ; false = frais interne (ex. déplacement non facturé au client mais à rembourser à l'avocat).
     */
    @Column(name = "billable", nullable = false)
    private Boolean billable = true;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 40)
    private InvoiceDossierServiceStatusEnum status = InvoiceDossierServiceStatusEnum.A_FACTURE;

    // Preuve / Justificatif stocké sur MinIO
    @Column(name = "receipt_object_name", length = 500)
    private String receiptObjectName;

    @Column(name = "receipt_file_name", length = 255)
    private String receiptFileName;

    @Column(name = "receipt_content_type", length = 120)
    private String receiptContentType;

    // Remboursement avocat
    @Column(name = "paid_by_type", nullable = false, length = 20)
    private String paidByType = "LAWYER"; // LAWYER | CABINET

    @Column(name = "paid_by_user_id", length = 120)
    private String paidByUserId;

    @Column(name = "paid_by_user_name", length = 255)
    private String paidByUserName;

    @Column(name = "reimbursement_status", nullable = false, length = 30)
    private String reimbursementStatus = "PENDING_APPROVAL"; // NOT_APPLICABLE | PENDING_APPROVAL | APPROVED | REJECTED | REIMBURSED

    @Column(name = "reimbursed_at")
    private LocalDate reimbursedAt;

    @Column(name = "workflow_comment", length = 1000)
    private String workflowComment;

    @Column(name = "reviewed_by", length = 150)
    private String reviewedBy;

    @Column(name = "reviewed_at")
    private java.time.LocalDateTime reviewedAt;

    // Personnalisation de l'affichage sur la facture client
    @Column(name = "invoice_title", length = 255)
    private String invoiceTitle;

    @Column(name = "invoice_description", length = 2000)
    private String invoiceDescription;

    @Column(name = "show_category_on_invoice", nullable = false)
    private Boolean showCategoryOnInvoice = true;

    @Column(name = "show_description_on_invoice", nullable = false)
    private Boolean showDescriptionOnInvoice = true;

    @Column(name = "show_quantity_on_invoice", nullable = false)
    private Boolean showQuantityOnInvoice = true;

    @Column(name = "display_order")
    private Integer displayOrder;

    @Column(name = "creation_date")
    private Date creationDate = new Date();

    @PrePersist
    @PreUpdate
    private void syncDefaultsAndTotal() {
        if (this.expenseDate == null) {
            this.expenseDate = LocalDate.now();
        }
        if (this.category == null || this.category.isBlank()) {
            this.category = "AUTRE";
        }
        if (this.quantity == null || this.quantity.compareTo(BigDecimal.ZERO) <= 0) {
            this.quantity = BigDecimal.ONE;
        }
        if (this.unitAmount == null) {
            this.unitAmount = BigDecimal.ZERO;
        }
        this.totalAmount = this.quantity.multiply(this.unitAmount).setScale(2, RoundingMode.HALF_UP);
        if (this.vatApplicable == null) {
            this.vatApplicable = true;
        }
        if (this.billable == null) {
            this.billable = true;
        }
        if (this.status == null) {
            this.status = InvoiceDossierServiceStatusEnum.A_FACTURE;
        }
        if (this.paidByType == null || this.paidByType.isBlank()) {
            this.paidByType = "LAWYER";
        }
        if ("CABINET".equalsIgnoreCase(this.paidByType)) {
            this.paidByType = "CABINET";
            this.reimbursementStatus = "NOT_APPLICABLE";
            this.reimbursedAt = null;
        } else {
            this.paidByType = "LAWYER";
            if (this.reimbursementStatus == null || this.reimbursementStatus.isBlank()
                    || "NOT_APPLICABLE".equalsIgnoreCase(this.reimbursementStatus)
                    || "TO_REIMBURSE".equalsIgnoreCase(this.reimbursementStatus)) {
                this.reimbursementStatus = "PENDING_APPROVAL";
            }
        }
        if (this.showCategoryOnInvoice == null) {
            this.showCategoryOnInvoice = true;
        }
        if (this.showDescriptionOnInvoice == null) {
            this.showDescriptionOnInvoice = true;
        }
        if (this.showQuantityOnInvoice == null) {
            this.showQuantityOnInvoice = true;
        }
        if (this.creationDate == null) {
            this.creationDate = new Date();
        }
    }
}
