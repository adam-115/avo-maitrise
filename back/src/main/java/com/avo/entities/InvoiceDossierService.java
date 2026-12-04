package com.avo.entities;

import java.time.LocalDate;
import java.util.Date;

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
import jakarta.persistence.Enumerated;
import jakarta.persistence.EnumType;
import lombok.Data;

@Entity
@Table(name = "invoice_dossier_services")
@Data
public class InvoiceDossierService {

    public InvoiceDossierService() {}
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String info;
    private Date creationDate = new Date();

    @Column(name = "service_date")
    private LocalDate serviceDate = LocalDate.now();

    private int nbrOfMinutes;
    @ManyToOne
    private Dossier dossier;
    @ManyToOne
    private InvoiceTypeOfService invoiceTypeOfService;
    
    @Enumerated(EnumType.STRING)
    private InvoiceDossierServiceStatusEnum status;

    @OneToOne
    private AppUser createdBy;
    @OneToOne
    private AppUser doneBy;

    // Options d'affichage sur la facture client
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

    @PrePersist
    @PreUpdate
    private void ensureDisplayDefaults() {
        if (this.showDescriptionOnInvoice == null) this.showDescriptionOnInvoice = true;
        if (this.showDurationOnInvoice == null) this.showDurationOnInvoice = true;
        if (this.showCodeOnInvoice == null) this.showCodeOnInvoice = true;
        if (this.showDateOnInvoice == null) this.showDateOnInvoice = true;
    }

}
