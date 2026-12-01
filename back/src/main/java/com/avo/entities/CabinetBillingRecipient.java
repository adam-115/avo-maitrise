package com.avo.entities;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
@Table(name = "cabinet_billing_recipient")
@Data
public class CabinetBillingRecipient {

    public CabinetBillingRecipient() {}

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cabinet_profile_id", nullable = false)
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private CabinetProfile cabinetProfile;

    @Column(name = "label", nullable = false, length = 150)
    private String label;

    @Column(name = "region", length = 100)
    private String region;

    @Column(name = "category", nullable = false, length = 30)
    private String category = "BATONNIER";

    @Column(name = "recipient_name", nullable = false, length = 500)
    private String recipientName;

    @Column(name = "recipient_address", length = 1000)
    private String recipientAddress;

    @Column(name = "is_default", nullable = false)
    private Boolean isDefault = false;

    @Column(name = "actif", nullable = false)
    private Boolean actif = true;

    @PrePersist
    @PreUpdate
    private void ensureDefaults() {
        if (this.category == null || this.category.isBlank()) {
            this.category = "BATONNIER";
        }
        if (this.isDefault == null) {
            this.isDefault = false;
        }
        if (this.actif == null) {
            this.actif = true;
        }
    }
}
