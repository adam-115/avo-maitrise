package com.avo.entities;

import java.time.LocalDateTime;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.hibernate.annotations.NotFound;
import org.hibernate.annotations.NotFoundAction;

import com.fasterxml.jackson.databind.JsonNode;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@org.hibernate.envers.Audited
@Entity
@Table(name = "screening_matches")
public class ScreeningMatch {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "screening_execution_id", nullable = true)
    private ScreeningExecution screeningExecution;
    
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "client_id")
    @NotFound(action = NotFoundAction.IGNORE)
    private ClientEntity client;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ubo_id", nullable = true)
    private UBO ubo ;

    private String yenteId;

    private Double score;

    private String targetName;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "raw_response", columnDefinition = "json")
    private JsonNode rawResponse;

    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "match_reason", columnDefinition = "TEXT")
    private String matchReason;

    @jakarta.persistence.Enumerated(jakarta.persistence.EnumType.STRING)
    @Column(name = "status", nullable = false, columnDefinition = "VARCHAR(50)")
    private ScreeningMatchStatus status = ScreeningMatchStatus.PENDING;

    @Column(name = "reviewer_comment", columnDefinition = "TEXT")
    private String reviewerComment;

    @Column(name = "reviewed_at")
    private LocalDateTime reviewedAt;

    @Column(name = "reviewed_by")
    private String reviewedBy;

    @Column(name = "yente_last_update")
    private String yenteLastUpdate;

    @Column(name = "client_version_at_review")
    private Long clientVersionAtReview;

    // --- Photo retenue par l'analyste pour cette revue (recherche sur internet, archivée dans MinIO) ---

    /** Objet MinIO de la photo archivée ; jamais exposé au front (servie par /api/screening/matches/{id}/photo). */
    @Column(name = "photo_object_name", length = 500)
    private String photoObjectName;

    @Column(name = "photo_content_type", length = 100)
    private String photoContentType;

    /** Adresse d'origine de l'image. */
    @Column(name = "photo_image_url", length = 2048)
    private String photoImageUrl;

    /** Page où l'image est publiée : ce qui la rattache à la personne. */
    @Column(name = "photo_page_url", length = 2048)
    private String photoPageUrl;

    @Column(name = "photo_selected_by")
    private String photoSelectedBy;

    @Column(name = "photo_selected_at")
    private LocalDateTime photoSelectedAt;

    public ScreeningMatch() {}

    public String getPhotoObjectName() { return photoObjectName; }
    public void setPhotoObjectName(String photoObjectName) { this.photoObjectName = photoObjectName; }
    public String getPhotoContentType() { return photoContentType; }
    public void setPhotoContentType(String photoContentType) { this.photoContentType = photoContentType; }
    public String getPhotoImageUrl() { return photoImageUrl; }
    public void setPhotoImageUrl(String photoImageUrl) { this.photoImageUrl = photoImageUrl; }
    public String getPhotoPageUrl() { return photoPageUrl; }
    public void setPhotoPageUrl(String photoPageUrl) { this.photoPageUrl = photoPageUrl; }
    public String getPhotoSelectedBy() { return photoSelectedBy; }
    public void setPhotoSelectedBy(String photoSelectedBy) { this.photoSelectedBy = photoSelectedBy; }
    public LocalDateTime getPhotoSelectedAt() { return photoSelectedAt; }
    public void setPhotoSelectedAt(LocalDateTime photoSelectedAt) { this.photoSelectedAt = photoSelectedAt; }

    /** Reprend la photo d'une autre version de la même correspondance (mise à jour depuis un DTO, qui ne la porte pas). */
    public void copyPhotoFrom(ScreeningMatch other) {
        this.photoObjectName = other.photoObjectName;
        this.photoContentType = other.photoContentType;
        this.photoImageUrl = other.photoImageUrl;
        this.photoPageUrl = other.photoPageUrl;
        this.photoSelectedBy = other.photoSelectedBy;
        this.photoSelectedAt = other.photoSelectedAt;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public ScreeningExecution getScreeningExecution() { return screeningExecution; }
    public void setScreeningExecution(ScreeningExecution screeningExecution) { this.screeningExecution = screeningExecution; }

    public ClientEntity getClient() { return client; }
    public void setClient(ClientEntity client) { this.client = client; }

    public UBO getUbo() { return ubo; }
    public void setUbo(UBO ubo) { this.ubo = ubo; }

    public String getYenteId() { return yenteId; }
    public void setYenteId(String yenteId) { this.yenteId = yenteId; }

    public Double getScore() { return score; }
    public void setScore(Double score) { this.score = score; }

    public String getTargetName() { return targetName; }
    public void setTargetName(String targetName) { this.targetName = targetName; }

    public JsonNode getRawResponse() { return rawResponse; }
    public void setRawResponse(JsonNode rawResponse) { this.rawResponse = rawResponse; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public String getMatchReason() { return matchReason; }
    public void setMatchReason(String matchReason) { this.matchReason = matchReason; }

    public ScreeningMatchStatus getStatus() { return status; }
    public void setStatus(ScreeningMatchStatus status) { this.status = status; }

    public String getReviewerComment() { return reviewerComment; }
    public void setReviewerComment(String reviewerComment) { this.reviewerComment = reviewerComment; }

    public LocalDateTime getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(LocalDateTime reviewedAt) { this.reviewedAt = reviewedAt; }

    public String getReviewedBy() { return reviewedBy; }
    public void setReviewedBy(String reviewedBy) { this.reviewedBy = reviewedBy; }

    public String getYenteLastUpdate() { return yenteLastUpdate; }
    public void setYenteLastUpdate(String yenteLastUpdate) { this.yenteLastUpdate = yenteLastUpdate; }

    public Long getClientVersionAtReview() { return clientVersionAtReview; }
    public void setClientVersionAtReview(Long clientVersionAtReview) { this.clientVersionAtReview = clientVersionAtReview; }
}
