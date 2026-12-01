package com.avo.dtos;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class VatSummaryDTO {
    private LocalDate startDate;
    private LocalDate endDate;
    private String regime;
    private long totalInvoicesCount;
    private long totalCreditNotesCount;
    private BigDecimal totalBaseHT;
    private BigDecimal totalVatCollected;
    private BigDecimal totalTTC;
    private List<VatRateBreakdownDTO> byRate;
    private List<VatEntryDTO> entries;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class VatRateBreakdownDTO {
        private BigDecimal taxRate;
        private long documentCount;
        private BigDecimal baseHT;
        private BigDecimal vatAmount;
        private BigDecimal totalTTC;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class VatEntryDTO {
        private Long invoiceId;
        private String numeroFacture;
        private String invoiceType;
        private String status;
        private LocalDate issueDate;
        private String clientName;
        private String dossierRef;
        private BigDecimal baseHT;
        private BigDecimal taxRate;
        private BigDecimal vatAmount;
        private BigDecimal totalTTC;
    }
}
