package com.avo.entities;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import lombok.Data;

@org.hibernate.envers.Audited
@Entity
@Table(name = "invoice")
@Data
public class Invoice {

    public Invoice() {}

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String numeroFacture;
    @Column(name = "status", nullable = false, length = 30)
    @Enumerated(EnumType.STRING)
    private InvoiceStatusEnum status = InvoiceStatusEnum.DRAFT;
    @Column(name = "issue_date")
    private LocalDate issueDate;
    @Column(name = "due_date", nullable = false)
    private LocalDate dueDate;

    @org.hibernate.envers.NotAudited
    @OneToMany(mappedBy = "invoice")
    private List<InvoiceTimeEntry> invoiceTimeEntries;

    // Précision standard pour les devises (ex: 18 chiffres dont 2 après la virgule)
    @Column(name = "subtotal_amount", nullable = false, precision = 18, scale = 2)
    private BigDecimal subtotalAmount = BigDecimal.ZERO;

    @Column(name = "tax_rate", nullable = false, precision = 5, scale = 2)
    private BigDecimal taxRate = new BigDecimal("17.00");

    @Column(name = "total_amount", nullable = false, precision = 18, scale = 2)
    private BigDecimal totalAmount = BigDecimal.ZERO;

    // Indicateurs pour le processus de relance et de litige
    @Column(name = "dunning_level", nullable = false)
    private int dunningLevel = 0;

    @Column(name = "is_disputed", nullable = false)
    private boolean isDisputed = false;

    @ManyToOne
    @JoinColumn(name = "dossier_id")
    private Dossier dossier;

    @Column(name = "note", length = 500)
    private String note;

    // Destinataire de facturation (Tiers payeur : Bâtonnier / Assistance Judiciaire, Institution, Assurance...)
    @Column(name = "recipient_type", length = 30)
    private String recipientType = "CLIENT";

    @Column(name = "recipient_name", length = 500)
    private String recipientName;

    @Column(name = "recipient_address", length = 1000)
    private String recipientAddress;

    // Notre référence personnalisée sur la facture (N/réf. ; vide = titre & réf. du dossier)
    @Column(name = "our_reference", length = 255)
    private String ourReference;

    // Référence externe (ex. V/réf. Barreau / Assistance Judiciaire)
    @Column(name = "external_reference", length = 255)
    private String externalReference;

    // Titre personnalisé du document (ex. DEMANDE D'ACOMPTE 1 ; vide = FACTURE)
    @Column(name = "document_title", length = 120)
    private String documentTitle;

    // Note de crédit (Avoir)
    @Column(name = "invoice_type", length = 30)
    private String invoiceType = "FACTURE";

    @Column(name = "parent_invoice_id")
    private Long parentInvoiceId;

    @Column(name = "credit_note_reason", length = 500)
    private String creditNoteReason;

}
