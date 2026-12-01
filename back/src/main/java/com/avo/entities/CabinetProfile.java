package com.avo.entities;

import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Lob;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import lombok.Data;

@Entity
@Table(name = "cabinet_profile")
@Data
public class CabinetProfile {

    public CabinetProfile() {
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "name", nullable = false)
    private String name;

    @Column(name = "badge", length = 100)
    private String badge;

    @Column(name = "address")
    private String address;

    @Column(name = "city")
    private String city;

    @Column(name = "postal_code")
    private String postalCode;

    @Column(name = "country")
    private String country;

    @Column(name = "phone")
    private String phone;

    @Column(name = "email")
    private String email;

    @Column(name = "website")
    private String website;

    @Column(name = "siret")
    private String siret;

    @Column(name = "vat_number")
    private String vatNumber;

    @Column(name = "iban")
    private String iban;

    @Column(name = "bic")
    private String bic;

    @Lob
    @Column(name = "logo", columnDefinition = "LONGBLOB")
    private byte[] logo;

    @Column(name = "logo_content_type")
    private String logoContentType;

    @Column(name = "currency", length = 10)
    private String currency = "EUR";

    @Column(name = "tva_rate")
    private Double tvaRate = 20.0;

    // Assistance Judiciaire : coordonnées par défaut du Bâtonnier / Ordre des
    // Avocats
    @Column(name = "batonnier_name", length = 255)
    private String batonnierName;

    @Column(name = "batonnier_address", length = 500)
    private String batonnierAddress;

    @OneToMany(mappedBy = "cabinetProfile", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    @OrderBy("isDefault DESC, label ASC")
    private List<CabinetBillingRecipient> billingRecipients = new ArrayList<>();
}
