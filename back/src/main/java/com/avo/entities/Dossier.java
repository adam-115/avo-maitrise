package com.avo.entities;

import jakarta.persistence.*;
import java.util.Date;
import java.util.List;
import java.util.ArrayList;

@org.hibernate.envers.Audited
@Entity
@Table(name = "dossiers")
public class Dossier {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String referenceInterne;

    @Column(nullable = false)
    private String titre;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "description_audio_document_id")
    private Long descriptionAudioDocumentId;

    @ManyToOne(fetch = jakarta.persistence.FetchType.EAGER)
    @JoinColumn(name = "client_id")
    private ClientEntity client;

    @Column(name = "responsable_id")
    private String responsableId;

    @ElementCollection
    @CollectionTable(name = "dossier_intervenants", joinColumns = @JoinColumn(name = "dossier_id"))
    @Column(name = "intervenant_id")
    private List<String> intervenantsIds = new ArrayList<>();

    private String domaineJuridique;

    /**
     * Droit applicable au litige (FRANCE, LUXEMBOURG, BELGIQUE, ALLEMAGNE, SUISSE, INTERNATIONAL) : l'analyse
     * stratégique de l'IA s'appuie uniquement sur la jurisprudence et la législation de ce pays (+ international).
     * Null = « à définir » : l'IA refuse alors d'analyser plutôt que de deviner le droit applicable.
     */
    @Column(name = "pays_juridiction", length = 30)
    private String paysJuridiction;

    @Column(name = "priorite_id")
    private String prioriteID;

    @Column(name = "statut_id")
    private String statutID;

    @Column(name = "assistance_judiciaire", nullable = false)
    private boolean assistanceJudiciaire = false;

    @Column(name = "reference_assistance_judiciaire", length = 150)
    private String referenceAssistanceJudiciaire;

    @OneToMany(cascade = CascadeType.ALL, orphanRemoval = true)
    @JoinTable(name = "dossier_documents", joinColumns = @JoinColumn(name = "dossier_id"), inverseJoinColumns = @JoinColumn(name = "document_id"))
    private List<Document> documents = new ArrayList<>();

    @OneToMany(mappedBy = "dossier", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<DossierPartie> autresParties = new ArrayList<>();

    @Temporal(TemporalType.TIMESTAMP)
    private Date dateOuverture;

    @Temporal(TemporalType.TIMESTAMP)
    private Date dateCloture;

    @Temporal(TemporalType.TIMESTAMP)
    @Column(name = "updated_at")
    private Date updatedAt;

    @Column(name = "deleted", nullable = false)
    private boolean deleted = false;

    @Temporal(TemporalType.TIMESTAMP)
    @Column(name = "deleted_at")
    private Date deletedAt;

    @Column(name = "deleted_by", length = 120)
    private String deletedBy;

    // Contenus générés par l'IA : volumineux et réécrits à chaque échange, ils ne sont pas historisés
    // (sinon chaque message du chat dupliquerait tout l'historique dans dossiers_aud).
    @org.hibernate.envers.NotAudited
    @Column(name = "ai_strategy", columnDefinition = "LONGTEXT")
    private String aiStrategy;

    /**
     * Sources consultées, périmètre juridique et rapport de vérification (JSON) associés à {@link #aiStrategy}.
     * Permet de réafficher les liens cliquables [S1], [S2]... et le panneau « Sources et vérification »
     * après rechargement de la page.
     */
    @org.hibernate.envers.NotAudited
    @Column(name = "ai_strategy_sources", columnDefinition = "LONGTEXT")
    private String aiStrategySources;

    @org.hibernate.envers.NotAudited
    @Column(name = "ai_chat_history", columnDefinition = "LONGTEXT")
    private String aiChatHistory;

    public Dossier() {
    }

    public String getAiStrategy() {
        return aiStrategy;
    }

    public void setAiStrategy(String aiStrategy) {
        this.aiStrategy = aiStrategy;
    }

    public String getAiStrategySources() {
        return aiStrategySources;
    }

    public void setAiStrategySources(String aiStrategySources) {
        this.aiStrategySources = aiStrategySources;
    }

    public String getAiChatHistory() {
        return aiChatHistory;
    }

    public void setAiChatHistory(String aiChatHistory) {
        this.aiChatHistory = aiChatHistory;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getReferenceInterne() {
        return referenceInterne;
    }

    public void setReferenceInterne(String referenceInterne) {
        this.referenceInterne = referenceInterne;
    }

    public String getTitre() {
        return titre;
    }

    public void setTitre(String titre) {
        this.titre = titre;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public Long getDescriptionAudioDocumentId() {
        return descriptionAudioDocumentId;
    }

    public void setDescriptionAudioDocumentId(Long descriptionAudioDocumentId) {
        this.descriptionAudioDocumentId = descriptionAudioDocumentId;
    }

    public ClientEntity getClient() {
        return client;
    }

    public void setClient(ClientEntity client) {
        this.client = client;
    }

    public String getResponsableId() {
        return responsableId;
    }

    public void setResponsableId(String responsableId) {
        this.responsableId = responsableId;
    }

    public List<String> getIntervenantsIds() {
        return intervenantsIds;
    }

    public void setIntervenantsIds(List<String> intervenantsIds) {
        this.intervenantsIds = intervenantsIds;
    }

    public String getDomaineJuridique() {
        return domaineJuridique;
    }

    public void setDomaineJuridique(String domaineJuridique) {
        this.domaineJuridique = domaineJuridique;
    }

    public String getPaysJuridiction() {
        return paysJuridiction;
    }

    public void setPaysJuridiction(String paysJuridiction) {
        this.paysJuridiction = paysJuridiction;
    }

    public String getPrioriteID() {
        return prioriteID;
    }

    public void setPrioriteID(String prioriteID) {
        this.prioriteID = prioriteID;
    }

    public String getStatutID() {
        return statutID;
    }

    public void setStatutID(String statutID) {
        this.statutID = statutID;
    }

    public List<Document> getDocuments() {
        return documents;
    }

    public void setDocuments(List<Document> documents) {
        this.documents = documents;
    }

    public List<DossierPartie> getAutresParties() {
        return autresParties;
    }

    public void setAutresParties(List<DossierPartie> autresParties) {
        this.autresParties = autresParties;
    }

    public Date getDateOuverture() {
        return dateOuverture;
    }

    public void setDateOuverture(Date dateOuverture) {
        this.dateOuverture = dateOuverture;
    }

    public Date getDateCloture() {
        return dateCloture;
    }

    public void setDateCloture(Date dateCloture) {
        this.dateCloture = dateCloture;
    }

    public Date getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Date updatedAt) {
        this.updatedAt = updatedAt;
    }

    public boolean isDeleted() {
        return deleted;
    }

    public void setDeleted(boolean deleted) {
        this.deleted = deleted;
    }

    public Date getDeletedAt() {
        return deletedAt;
    }

    public void setDeletedAt(Date deletedAt) {
        this.deletedAt = deletedAt;
    }

    public String getDeletedBy() {
        return deletedBy;
    }

    public void setDeletedBy(String deletedBy) {
        this.deletedBy = deletedBy;
    }

    public boolean isAssistanceJudiciaire() {
        return assistanceJudiciaire;
    }

    public void setAssistanceJudiciaire(boolean assistanceJudiciaire) {
        this.assistanceJudiciaire = assistanceJudiciaire;
    }

    public String getReferenceAssistanceJudiciaire() {
        return referenceAssistanceJudiciaire;
    }

    public void setReferenceAssistanceJudiciaire(String referenceAssistanceJudiciaire) {
        this.referenceAssistanceJudiciaire = referenceAssistanceJudiciaire;
    }

    @PrePersist
    protected void onCreate() {
        if (dateOuverture == null) {
            dateOuverture = new Date();
        }
        updatedAt = new Date();
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = new Date();
    }
}
