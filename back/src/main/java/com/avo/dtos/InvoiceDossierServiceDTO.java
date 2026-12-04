package com.avo.dtos;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import java.time.LocalDate;
import java.util.Date;
import com.avo.entities.InvoiceDossierServiceStatusEnum;

@Data
@Builder
@AllArgsConstructor
public class InvoiceDossierServiceDTO {
    public InvoiceDossierServiceDTO() {}

    public static class InvoiceDossierServiceDTOBuilder {
        public InvoiceDossierServiceDTOBuilder() {}
    }

    private Long id;
    private String info;
    private Date creationDate;
    private LocalDate serviceDate;
    private int nbrOfMinutes;
    private DossierDTO dossier;
    private InvoiceTypeOfServiceDTO invoiceTypeOfService;
    private InvoiceDossierServiceStatusEnum status;
    private UserDTO createdBy;
    private UserDTO doneBy;

    // Options d'affichage sur la facture
    private String invoiceTitle;
    private String invoiceDescription;
    private Boolean showDescriptionOnInvoice;
    private Boolean showDurationOnInvoice;
    private Boolean showCodeOnInvoice;
    private LocalDate invoiceDate;
    private Boolean showDateOnInvoice;
}
