package com.avo.dtos;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Date;

import com.avo.entities.InvoiceDossierServiceStatusEnum;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;

@Data
@AllArgsConstructor
@Builder
public class DossierExpenseDTO {
    public DossierExpenseDTO() {}

    private Long id;
    private Long dossierId;
    private String dossierReference;
    private String dossierTitre;
    private Long invoiceId;
    private String invoiceNumber;

    @NotNull(message = "La date du frais est obligatoire")
    private LocalDate expenseDate;

    @NotBlank(message = "La catégorie est obligatoire")
    @Size(max = 40)
    private String category;

    @NotBlank(message = "La description est obligatoire")
    @Size(max = 500)
    private String description;

    @PositiveOrZero
    private BigDecimal quantity;

    @PositiveOrZero
    private BigDecimal unitAmount;

    @PositiveOrZero
    private BigDecimal totalAmount;

    private Boolean vatApplicable;
    private Boolean billable;
    private InvoiceDossierServiceStatusEnum status;

    // Preuve / Justificatif
    private String receiptFileName;
    private String receiptContentType;
    private Boolean hasReceipt;

    // Remboursement avocat
    private String paidByType; // LAWYER | CABINET
    private String paidByUserId;
    private String paidByUserName;
    private String reimbursementStatus; // NOT_APPLICABLE | PENDING_APPROVAL | APPROVED | REJECTED | REIMBURSED
    private LocalDate reimbursedAt;
    private String workflowComment;
    private String reviewedBy;
    private java.time.LocalDateTime reviewedAt;

    // Personnalisation de l'affichage sur la facture client
    private String invoiceTitle;
    private String invoiceDescription;
    private Boolean showCategoryOnInvoice;
    private Boolean showDescriptionOnInvoice;
    private Boolean showQuantityOnInvoice;
    private Integer displayOrder;

    private Date creationDate;
}
