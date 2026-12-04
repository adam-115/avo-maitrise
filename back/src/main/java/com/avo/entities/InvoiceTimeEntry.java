package com.avo.entities;

import java.math.BigDecimal;
import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Data;

@Entity
@Table(name = "invoice_time_entry")
@Data
public class InvoiceTimeEntry {

    public InvoiceTimeEntry() {}
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    private Invoice invoice;

    @OneToOne
    InvoiceDossierService invoiceDossierService;

    @Column(nullable = false)
    private int nbrOfMinutes;

    @Column(nullable = false)
    private BigDecimal price5min;

    @Column(name = "is_forfait", nullable = false)
    private Boolean isForfait = false;

    @Column(name = "forfait_amount", precision = 19, scale = 2)
    private BigDecimal forfaitAmount;

    // Options d'affichage sur la facture (recopiées depuis la prestation, surchageables dans l'éditeur)
    @Column(name = "invoice_title", length = 255)
    private String invoiceTitle;

    @Column(name = "invoice_description", columnDefinition = "TEXT")
    private String invoiceDescription;

    @Column(name = "show_description_on_invoice", nullable = false)
    private Boolean showDescriptionOnInvoice = true;

    @Column(name = "show_duration_on_invoice", nullable = false)
    private Boolean showDurationOnInvoice = true;

    @Column(name = "show_code_on_invoice", nullable = false)
    private Boolean showCodeOnInvoice = true;

    @Column(name = "invoice_date")
    private LocalDate invoiceDate;

    @Column(name = "show_date_on_invoice", nullable = false)
    private Boolean showDateOnInvoice = true;

    @Column(name = "display_order")
    private Integer displayOrder;

    @PrePersist
    @PreUpdate
    private void ensureDefaults() {
        if (this.isForfait == null) {
            this.isForfait = false;
        }
        if (this.price5min == null) {
            this.price5min = BigDecimal.ZERO;
        }
        if (this.showDescriptionOnInvoice == null) {
            this.showDescriptionOnInvoice = true;
        }
        if (this.showDurationOnInvoice == null) {
            this.showDurationOnInvoice = true;
        }
        if (this.showCodeOnInvoice == null) {
            this.showCodeOnInvoice = true;
        }
        if (this.showDateOnInvoice == null) {
            this.showDateOnInvoice = true;
        }
    }
}
