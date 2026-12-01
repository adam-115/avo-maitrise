package com.avo.mappers;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.ReportingPolicy;

import com.avo.dtos.DossierExpenseDTO;
import com.avo.entities.DossierExpense;

@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface DossierExpenseMapper {

    @Mapping(source = "dossier.id", target = "dossierId")
    @Mapping(source = "dossier.referenceInterne", target = "dossierReference")
    @Mapping(source = "dossier.titre", target = "dossierTitre")
    @Mapping(source = "invoice.id", target = "invoiceId")
    @Mapping(source = "invoice.numeroFacture", target = "invoiceNumber")
    @Mapping(target = "hasReceipt", expression = "java(entity.getReceiptObjectName() != null && !entity.getReceiptObjectName().isBlank())")
    DossierExpenseDTO toDto(DossierExpense entity);

    @Mapping(target = "dossier", ignore = true)
    @Mapping(target = "invoice", ignore = true)
    @Mapping(target = "receiptObjectName", ignore = true)
    @Mapping(target = "receiptFileName", ignore = true)
    @Mapping(target = "receiptContentType", ignore = true)
    DossierExpense toEntity(DossierExpenseDTO dto);
}
