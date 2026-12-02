package com.avo.entities;

import java.math.BigDecimal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Data;

@Entity
@Table(name = "expense_category")
@Data
public class ExpenseCategory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "code", nullable = false, unique = true, length = 40)
    private String code;

    @Column(name = "label", nullable = false, length = 150)
    private String label;

    @Column(name = "description", length = 500)
    private String description;

    @Column(name = "default_vat_applicable", nullable = false)
    private Boolean defaultVatApplicable = true;

    @Column(name = "default_unit_amount", precision = 18, scale = 2)
    private BigDecimal defaultUnitAmount;

    @Column(name = "actif", nullable = false)
    private Boolean actif = true;

    @Column(name = "display_order", nullable = false)
    private Integer displayOrder = 0;

    @PrePersist
    @PreUpdate
    private void normalize() {
        if (this.code != null) {
            this.code = this.code.trim().toUpperCase().replaceAll("\\s+", "_");
        }
        if (this.label != null) {
            this.label = this.label.trim();
        }
        if (this.defaultVatApplicable == null) {
            this.defaultVatApplicable = true;
        }
        if (this.actif == null) {
            this.actif = true;
        }
        if (this.displayOrder == null) {
            this.displayOrder = 0;
        }
    }
}
