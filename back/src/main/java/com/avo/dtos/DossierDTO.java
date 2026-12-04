package com.avo.dtos;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.util.Date;
import java.util.List;
import java.util.ArrayList;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Data
@AllArgsConstructor
@Builder
public class DossierDTO {
    public DossierDTO() {}

    public static class DossierDTOBuilder {
        public DossierDTOBuilder() {}
    }

    private Long id;

    @Size(max = 50, message = "La référence interne ne doit pas dépasser 50 caractères")
    private String referenceInterne;

    @NotBlank(message = "Le titre du dossier est obligatoire")
    @Size(max = 255, message = "Le titre du dossier ne doit pas dépasser 255 caractères")
    private String titre;

    @Size(max = 2000, message = "La description ne doit pas dépasser 2000 caractères")
    private String description;

    private Long descriptionAudioDocumentId;

    private ClientEntityDTO client;
    private String responsableId;
    private List<String> intervenantsIds = new ArrayList<>();
    private String domaineJuridique;
    /** Droit applicable au litige (pays de la jurisprudence utilisée par l'IA), null = à définir. */
    private String paysJuridiction;
    private String prioriteID;
    private String statutID;
    private boolean assistanceJudiciaire;
    @Size(max = 150, message = "La référence d'assistance judiciaire ne doit pas dépasser 150 caractères")
    private String referenceAssistanceJudiciaire;
    private List<DocumentDTO> documents = new ArrayList<>();
    private Date dateOuverture;
    private Date dateCloture;
    private Date updated_at;
    private boolean deleted;
    private Date deletedAt;
    private String deletedBy;
    private String aiStrategy;
    private String aiStrategySources;
    private String aiChatHistory;
    private List<DossierPartieDTO> autresParties = new ArrayList<>();
}
