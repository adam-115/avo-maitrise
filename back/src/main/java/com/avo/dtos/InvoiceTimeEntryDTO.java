package com.avo.dtos;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@AllArgsConstructor
@Builder
public class InvoiceTimeEntryDTO {
    public InvoiceTimeEntryDTO() {}

    public static class InvoiceTimeEntryDTOBuilder {
        public InvoiceTimeEntryDTOBuilder() {}
    }

    private Long id;
    private InvoiceDossierServiceDTO invoiceDossierService;
    private int nbrOfMinutes;
    private BigDecimal price5min;
    private Boolean isForfait;
    private BigDecimal forfaitAmount;
    private String invoiceTitle;
    private String invoiceDescription;
    private Boolean showDescriptionOnInvoice;
    private Boolean showDurationOnInvoice;
    private Boolean showCodeOnInvoice;
    private LocalDate invoiceDate;
    private Boolean showDateOnInvoice;
    private Integer displayOrder;
}
