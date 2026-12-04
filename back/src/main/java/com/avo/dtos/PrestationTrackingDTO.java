package com.avo.dtos;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Date;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class PrestationTrackingDTO {
    private long totalCount;
    private long totalMinutes;
    private long unbilledMinutes;
    private long billedMinutes;
    private BigDecimal totalAmountHT;
    private List<LawyerPrestationSummaryDTO> byLawyer;
    private List<PrestationTrackingItemDTO> items;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class LawyerPrestationSummaryDTO {
        private Long lawyerId;
        private String lawyerName;
        private long prestationCount;
        private long totalMinutes;
        private long unbilledMinutes;
        private long billedMinutes;
        private BigDecimal totalAmountHT;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PrestationTrackingItemDTO {
        private Long id;
        private LocalDate serviceDate;
        private Date creationDate;
        private Long dossierId;
        private String dossierRef;
        private String dossierTitre;
        private String clientName;
        private String typeCode;
        private String typeDescription;
        private String info;
        private int nbrOfMinutes;
        private BigDecimal amountHT;
        private String status;
        private Long doneById;
        private String doneByName;
        private Long createdById;
        private String createdByName;
        private boolean assistanceJudiciaire;
        private String referenceAssistanceJudiciaire;
    }
}
