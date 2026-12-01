package com.avo.entities;

import java.math.BigDecimal;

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

    @PrePersist
    @PreUpdate
    private void ensureDefaults() {
        if (this.isForfait == null) {
            this.isForfait = false;
        }
        if (this.price5min == null) {
            this.price5min = BigDecimal.ZERO;
        }
    }
}
