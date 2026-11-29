package com.avo.entities;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Configuration du filtrage sanctions et PEP, modifiable à chaud depuis Administration (une seule ligne, id = 1).
 * Une colonne vide reprend la valeur de application.properties (swiftcheck.api.*, aml.suspect.threshold).
 * Le secret du client Keycloak est chiffré en AES-256-GCM avant stockage.
 */
@Entity
@Table(name = "aml_screening_config")
@Getter
@Setter
@NoArgsConstructor
public class AmlScreeningConfig {

    @Id
    private Long id = 1L;

    /** Adresse du service de filtrage. */
    @Column(name = "service_url", length = 500)
    private String serviceUrl;

    /** Adresse d'obtention des jetons (Keycloak, flux client_credentials). */
    @Column(name = "token_url", length = 500)
    private String tokenUrl;

    @Column(name = "client_id")
    private String clientId;

    @Column(name = "client_secret_enc", columnDefinition = "TEXT")
    private String clientSecretEnc;

    @Column(name = "dataset", length = 100)
    private String dataset;

    /** Score à partir duquel une correspondance rend le client « suspect » (et score minimal demandé au service). */
    @Column(name = "suspect_threshold")
    private Double suspectThreshold;

    @Column(name = "timeout_ms")
    private Integer timeoutMs;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Column(name = "updated_by")
    private String updatedBy;
}
