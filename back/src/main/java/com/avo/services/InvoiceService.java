package com.avo.services;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.avo.dtos.InvoiceDTO;
import com.avo.entities.Invoice;
import com.avo.entities.InvoiceDossierServiceStatusEnum;
import com.avo.entities.InvoiceStatusEnum;
import com.avo.entities.InvoiceTimeEntry;
import com.avo.mappers.InvoiceMapper;
import com.avo.repositories.InvoiceRepository;
import com.querydsl.core.types.Predicate;

@Service
@Transactional
public class InvoiceService {

    private final InvoiceRepository repository;
    private final InvoiceMapper mapper;
    private final InvoiceTimeEntryService timeEntryService;
    private final InvoiceDossierServiceService dossierServiceService;
    private final com.avo.repositories.DossierExpenseRepository dossierExpenseRepository;
    private final com.avo.mappers.DossierExpenseMapper dossierExpenseMapper;
    private final com.avo.repositories.DossierRepository dossierRepository;

    public InvoiceService(InvoiceRepository repository, InvoiceMapper mapper, 
                          InvoiceTimeEntryService timeEntryService, 
                          InvoiceDossierServiceService dossierServiceService,
                          com.avo.repositories.DossierExpenseRepository dossierExpenseRepository,
                          com.avo.mappers.DossierExpenseMapper dossierExpenseMapper,
                          com.avo.repositories.DossierRepository dossierRepository) {
        this.repository = repository;
        this.mapper = mapper;
        this.timeEntryService = timeEntryService;
        this.dossierServiceService = dossierServiceService;
        this.dossierExpenseRepository = dossierExpenseRepository;
        this.dossierExpenseMapper = dossierExpenseMapper;
        this.dossierRepository = dossierRepository;
    }

    public Page<InvoiceDTO> findAll(Pageable pageable) {
        return repository.findAll(pageable).map(mapper::toDto);
    }

    public Page<InvoiceDTO> search(Predicate predicate, Pageable pageable) {
        return repository.findAll(predicate, pageable).map(mapper::toDto);
    }

    public InvoiceDTO findById(Long id) {
        return repository.findById(id).map(inv -> populateExpenses(mapper.toDto(inv))).orElse(null);
    }

    private InvoiceDTO populateExpenses(InvoiceDTO dto) {
        if (dto == null || dto.getId() == null) return dto;
        if (dto.getInvoiceTimeEntries() != null && dto.getInvoiceTimeEntries().size() > 1) {
            dto.getInvoiceTimeEntries().sort(
                java.util.Comparator.comparing(
                    com.avo.dtos.InvoiceTimeEntryDTO::getDisplayOrder,
                    java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder())
                ).thenComparing(
                    com.avo.dtos.InvoiceTimeEntryDTO::getId,
                    java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder())
                )
            );
        }
        List<com.avo.entities.DossierExpense> expenses = dossierExpenseRepository.findByInvoiceIdOrdered(dto.getId());
        dto.setExpenses(expenses.stream().map(dossierExpenseMapper::toDto).collect(java.util.stream.Collectors.toList()));
        dto.setExpenseIds(expenses.stream().map(com.avo.entities.DossierExpense::getId).collect(java.util.stream.Collectors.toList()));
        return dto;
    }

    private void syncInvoiceExpenses(Invoice savedInvoice, List<Long> requestedExpenseIds,
                                     List<com.avo.dtos.DossierExpenseDTO> updatedExpenses,
                                     boolean isDraft, InvoiceDossierServiceStatusEnum targetStatus) {
        List<com.avo.entities.DossierExpense> currentExpenses = dossierExpenseRepository.findByInvoiceIdOrdered(savedInvoice.getId());
        if (isDraft && requestedExpenseIds != null) {
            java.util.Map<Long, com.avo.dtos.DossierExpenseDTO> editsById = new java.util.HashMap<>();
            if (updatedExpenses != null) {
                for (com.avo.dtos.DossierExpenseDTO ed : updatedExpenses) {
                    if (ed.getId() != null) {
                        editsById.put(ed.getId(), ed);
                    }
                }
            }
            for (com.avo.entities.DossierExpense existing : currentExpenses) {
                if (!requestedExpenseIds.contains(existing.getId())) {
                    existing.setInvoice(null);
                    existing.setDisplayOrder(null);
                    existing.setStatus(InvoiceDossierServiceStatusEnum.A_FACTURE);
                    dossierExpenseRepository.save(existing);
                }
            }
            if (!requestedExpenseIds.isEmpty()) {
                List<com.avo.entities.DossierExpense> toAttach = dossierExpenseRepository.findAllById(requestedExpenseIds);
                for (com.avo.entities.DossierExpense exp : toAttach) {
                    com.avo.dtos.DossierExpenseDTO edit = editsById.get(exp.getId());
                    Integer resolvedOrder = null;
                    if (edit != null) {
                        if (edit.getDescription() != null && !edit.getDescription().isBlank()) {
                            exp.setDescription(edit.getDescription().trim());
                        }
                        if (edit.getQuantity() != null) {
                            exp.setQuantity(edit.getQuantity());
                        }
                        if (edit.getUnitAmount() != null) {
                            exp.setUnitAmount(edit.getUnitAmount());
                        }
                        if (edit.getVatApplicable() != null) {
                            exp.setVatApplicable(edit.getVatApplicable());
                        }
                        exp.setInvoiceTitle(edit.getInvoiceTitle() != null && !edit.getInvoiceTitle().isBlank() ? edit.getInvoiceTitle().trim() : null);
                        exp.setInvoiceDescription(edit.getInvoiceDescription() != null && !edit.getInvoiceDescription().isBlank() ? edit.getInvoiceDescription().trim() : null);
                        if (edit.getShowCategoryOnInvoice() != null) {
                            exp.setShowCategoryOnInvoice(edit.getShowCategoryOnInvoice());
                        }
                        if (edit.getShowDescriptionOnInvoice() != null) {
                            exp.setShowDescriptionOnInvoice(edit.getShowDescriptionOnInvoice());
                        }
                        if (edit.getShowQuantityOnInvoice() != null) {
                            exp.setShowQuantityOnInvoice(edit.getShowQuantityOnInvoice());
                        }
                        resolvedOrder = edit.getDisplayOrder();
                    }
                    if (resolvedOrder == null) {
                        int idx = requestedExpenseIds.indexOf(exp.getId());
                        if (idx >= 0) {
                            resolvedOrder = idx + 1;
                        }
                    }
                    exp.setDisplayOrder(resolvedOrder);
                    exp.setInvoice(savedInvoice);
                    exp.setStatus(targetStatus);
                    dossierExpenseRepository.save(exp);
                }
            }
        } else {
            for (com.avo.entities.DossierExpense existing : currentExpenses) {
                if (InvoiceStatusEnum.CANCELLED.equals(savedInvoice.getStatus())) {
                    existing.setInvoice(null);
                    existing.setDisplayOrder(null);
                    existing.setStatus(InvoiceDossierServiceStatusEnum.A_FACTURE);
                } else {
                    existing.setStatus(targetStatus);
                }
                dossierExpenseRepository.save(existing);
            }
        }
    }

    public InvoiceDTO create(InvoiceDTO dto) {
        Invoice entity = mapper.toEntity(dto);
        
        // Default status
        entity.setStatus(InvoiceStatusEnum.DRAFT);

        // Si le dossier est sous Assistance Judiciaire, pré-remplir V/réf. si vide
        if (entity.getDossier() != null && entity.getDossier().getId() != null
                && (entity.getExternalReference() == null || entity.getExternalReference().isBlank())) {
            dossierRepository.findById(entity.getDossier().getId()).ifPresent(fullDossier -> {
                if (fullDossier.isAssistanceJudiciaire()
                        && fullDossier.getReferenceAssistanceJudiciaire() != null
                        && !fullDossier.getReferenceAssistanceJudiciaire().isBlank()) {
                    entity.setExternalReference(fullDossier.getReferenceAssistanceJudiciaire().trim());
                }
            });
        }
        
        // Generate numeroFacture
        String dossierId = (entity.getDossier() != null && entity.getDossier().getId() != null) ? entity.getDossier().getId().toString() : "0";
        String clientId = (entity.getDossier() != null && entity.getDossier().getClient() != null && entity.getDossier().getClient().getId() != null) ? entity.getDossier().getClient().getId().toString() : "0";
        String timestamp = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMddHHmmss"));
        entity.setNumeroFacture("INV-" + dossierId + "-" + clientId + "-" + timestamp);
        
        Invoice savedInvoice = repository.save(entity);
        
        if (entity.getInvoiceTimeEntries() != null) {
            int orderIdx = 1;
            for (InvoiceTimeEntry entry : entity.getInvoiceTimeEntries()) {
                entry.setInvoice(savedInvoice);
                if (entry.getDisplayOrder() == null) {
                    entry.setDisplayOrder(orderIdx);
                }
                orderIdx++;
                
                if (entry.getInvoiceDossierService() != null) {
                    entry.getInvoiceDossierService().setStatus(InvoiceDossierServiceStatusEnum.EN_COURS_DE_FACTURATION);
                    dossierServiceService.saveEntity(entry.getInvoiceDossierService());
                }
                
                timeEntryService.saveEntity(entry);
            }
        }

        if (dto.getExpenseIds() != null && !dto.getExpenseIds().isEmpty()) {
            syncInvoiceExpenses(savedInvoice, dto.getExpenseIds(), dto.getExpenses(), true, InvoiceDossierServiceStatusEnum.EN_COURS_DE_FACTURATION);
        }
        
        return populateExpenses(mapper.toDto(savedInvoice));
    }

    public InvoiceDTO update(InvoiceDTO dto) {
        Invoice entity = mapper.toEntity(dto);
        
        Invoice existingInvoice = repository.findById(entity.getId()).orElse(null);
        boolean isDraft = existingInvoice == null || InvoiceStatusEnum.DRAFT.equals(existingInvoice.getStatus());

        if (!isDraft) {
            // Block modification of time entries and billing fields if invoice is not DRAFT
            if (existingInvoice != null) {
                entity.setInvoiceTimeEntries(existingInvoice.getInvoiceTimeEntries());
                entity.setTaxRate(existingInvoice.getTaxRate());
                entity.setSubtotalAmount(existingInvoice.getSubtotalAmount());
                entity.setTotalAmount(existingInvoice.getTotalAmount());
                entity.setDueDate(existingInvoice.getDueDate());
                entity.setNote(existingInvoice.getNote());
                entity.setIssueDate(existingInvoice.getIssueDate());
                entity.setRecipientType(existingInvoice.getRecipientType());
                entity.setRecipientName(existingInvoice.getRecipientName());
                entity.setRecipientAddress(existingInvoice.getRecipientAddress());
                entity.setOurReference(existingInvoice.getOurReference());
                entity.setExternalReference(existingInvoice.getExternalReference());
                entity.setDocumentTitle(existingInvoice.getDocumentTitle());
            }
        }

        if (isDraft && existingInvoice != null && existingInvoice.getInvoiceTimeEntries() != null) {
            java.util.List<Long> incomingIds = new java.util.ArrayList<>();
            if (entity.getInvoiceTimeEntries() != null) {
                incomingIds = entity.getInvoiceTimeEntries().stream()
                        .filter(e -> e.getId() != null)
                        .map(InvoiceTimeEntry::getId)
                        .collect(java.util.stream.Collectors.toList());
            }
            
            for (InvoiceTimeEntry existingEntry : existingInvoice.getInvoiceTimeEntries()) {
                if (!incomingIds.contains(existingEntry.getId())) {
                    if (existingEntry.getInvoiceDossierService() != null) {
                        existingEntry.getInvoiceDossierService().setStatus(InvoiceDossierServiceStatusEnum.A_FACTURE);
                        dossierServiceService.saveEntity(existingEntry.getInvoiceDossierService());
                    }
                    timeEntryService.delete(existingEntry.getId());
                }
            }
        }

        Invoice savedInvoice = repository.save(entity);
        
        // Synchronize prestation status according to invoice status
        InvoiceDossierServiceStatusEnum targetPrestationStatus;
        if (InvoiceStatusEnum.PAID.equals(savedInvoice.getStatus())
                || InvoiceStatusEnum.ISSUED.equals(savedInvoice.getStatus())
                || InvoiceStatusEnum.PARTIALLY_PAID.equals(savedInvoice.getStatus())
                || InvoiceStatusEnum.OVERDUE.equals(savedInvoice.getStatus())) {
            targetPrestationStatus = InvoiceDossierServiceStatusEnum.FACTUREE;
        } else if (InvoiceStatusEnum.CANCELLED.equals(savedInvoice.getStatus())) {
            targetPrestationStatus = InvoiceDossierServiceStatusEnum.A_FACTURE;
        } else {
            targetPrestationStatus = InvoiceDossierServiceStatusEnum.EN_COURS_DE_FACTURATION;
        }

        List<InvoiceTimeEntry> entriesToProcess = isDraft ? entity.getInvoiceTimeEntries() : (existingInvoice != null ? existingInvoice.getInvoiceTimeEntries() : null);
        if (entriesToProcess != null) {
            int orderIdx = 1;
            for (InvoiceTimeEntry entry : entriesToProcess) {
                if (isDraft) {
                    entry.setInvoice(savedInvoice);
                    if (entry.getDisplayOrder() == null) {
                        entry.setDisplayOrder(orderIdx);
                    }
                    timeEntryService.saveEntity(entry);
                }
                orderIdx++;
                if (entry.getInvoiceDossierService() != null) {
                    entry.getInvoiceDossierService().setStatus(targetPrestationStatus);
                    dossierServiceService.saveEntity(entry.getInvoiceDossierService());
                }
            }
        }

        syncInvoiceExpenses(savedInvoice, dto.getExpenseIds(), dto.getExpenses(), isDraft, targetPrestationStatus);
        
        return populateExpenses(mapper.toDto(savedInvoice));
    }

    public InvoiceDTO createCreditNote(Long parentInvoiceId, String reason) {
        Invoice parent = repository.findById(parentInvoiceId)
                .orElseThrow(() -> new RuntimeException("Facture d'origine introuvable : " + parentInvoiceId));

        if ("CREDIT_NOTE".equalsIgnoreCase(parent.getInvoiceType())) {
            throw new IllegalArgumentException("Impossible de créer une note de crédit sur une note de crédit.");
        }
        if (InvoiceStatusEnum.DRAFT.equals(parent.getStatus())) {
            throw new IllegalArgumentException("Une facture en brouillon peut être modifiée directement sans note de crédit.");
        }

        Invoice creditNote = new Invoice();
        creditNote.setInvoiceType("CREDIT_NOTE");
        creditNote.setParentInvoiceId(parent.getId());
        creditNote.setCreditNoteReason(reason != null ? reason.trim() : null);
        creditNote.setDocumentTitle("NOTE DE CRÉDIT");
        creditNote.setStatus(InvoiceStatusEnum.DRAFT);
        creditNote.setIssueDate(java.time.LocalDate.now());
        creditNote.setDueDate(java.time.LocalDate.now());
        creditNote.setDossier(parent.getDossier());
        creditNote.setRecipientType(parent.getRecipientType());
        creditNote.setRecipientName(parent.getRecipientName());
        creditNote.setRecipientAddress(parent.getRecipientAddress());
        creditNote.setOurReference(parent.getOurReference());
        creditNote.setExternalReference(parent.getExternalReference());
        creditNote.setTaxRate(parent.getTaxRate());
        creditNote.setSubtotalAmount(parent.getSubtotalAmount());
        creditNote.setTotalAmount(parent.getTotalAmount());
        creditNote.setNote(
                "Note de crédit relative à la facture N° "
                + (parent.getNumeroFacture() != null ? parent.getNumeroFacture() : ("#" + parent.getId()))
                + (reason != null && !reason.isBlank() ? " — Motif : " + reason.trim() : "")
        );

        String dossierId = (parent.getDossier() != null && parent.getDossier().getId() != null)
                ? parent.getDossier().getId().toString() : "0";
        String clientId = (parent.getDossier() != null && parent.getDossier().getClient() != null
                && parent.getDossier().getClient().getId() != null)
                ? parent.getDossier().getClient().getId().toString() : "0";
        String timestamp = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMddHHmmss"));
        creditNote.setNumeroFacture("NC-" + dossierId + "-" + clientId + "-" + timestamp);

        Invoice savedCreditNote = repository.save(creditNote);

        if (parent.getInvoiceTimeEntries() != null) {
            List<InvoiceTimeEntry> sortedParentEntries = new java.util.ArrayList<>(parent.getInvoiceTimeEntries());
            sortedParentEntries.sort(
                java.util.Comparator.comparing(
                    InvoiceTimeEntry::getDisplayOrder,
                    java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder())
                ).thenComparing(
                    InvoiceTimeEntry::getId,
                    java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder())
                )
            );
            List<InvoiceTimeEntry> copiedEntries = new java.util.ArrayList<>();
            int copyIdx = 1;
            for (InvoiceTimeEntry src : sortedParentEntries) {
                InvoiceTimeEntry copy = new InvoiceTimeEntry();
                copy.setInvoice(savedCreditNote);
                copy.setDisplayOrder(src.getDisplayOrder() != null ? src.getDisplayOrder() : copyIdx);
                copyIdx++;
                // Ne pas réutiliser la FK @OneToOne invoiceDossierService pour éviter une violation d'unicité
                copy.setInvoiceDossierService(null);
                copy.setNbrOfMinutes(src.getNbrOfMinutes());
                copy.setPrice5min(src.getPrice5min());
                copy.setIsForfait(src.getIsForfait());
                copy.setForfaitAmount(src.getForfaitAmount());

                String snapTitle = src.getInvoiceTitle();
                if ((snapTitle == null || snapTitle.isBlank()) && src.getInvoiceDossierService() != null
                        && src.getInvoiceDossierService().getInvoiceTypeOfService() != null) {
                    String code = src.getInvoiceDossierService().getInvoiceTypeOfService().getCode();
                    String desc = src.getInvoiceDossierService().getInvoiceTypeOfService().getDescription();
                    boolean showCode = src.getShowCodeOnInvoice() == null || src.getShowCodeOnInvoice();
                    snapTitle = (showCode && code != null && !code.isBlank())
                            ? (desc != null && !desc.isBlank() ? code + " - " + desc : code)
                            : (desc != null ? desc : "Prestation");
                }
                copy.setInvoiceTitle(snapTitle != null ? snapTitle : "Prestation");

                String snapDesc = src.getInvoiceDescription();
                if ((snapDesc == null || snapDesc.isBlank()) && src.getInvoiceDossierService() != null) {
                    snapDesc = src.getInvoiceDossierService().getInfo();
                }
                copy.setInvoiceDescription(snapDesc);
                copy.setShowCodeOnInvoice(false);
                copy.setShowDescriptionOnInvoice(src.getShowDescriptionOnInvoice() == null || src.getShowDescriptionOnInvoice());
                copy.setShowDurationOnInvoice(src.getShowDurationOnInvoice() == null || src.getShowDurationOnInvoice());
                java.time.LocalDate snapDate = src.getInvoiceDate();
                if (snapDate == null && src.getInvoiceDossierService() != null) {
                    snapDate = src.getInvoiceDossierService().getInvoiceDate() != null
                            ? src.getInvoiceDossierService().getInvoiceDate()
                            : src.getInvoiceDossierService().getServiceDate();
                }
                copy.setInvoiceDate(snapDate);
                copy.setShowDateOnInvoice(src.getShowDateOnInvoice() == null || src.getShowDateOnInvoice());

                copiedEntries.add(timeEntryService.saveEntity(copy));
            }
            savedCreditNote.setInvoiceTimeEntries(copiedEntries);
        }

        return mapper.toDto(savedCreditNote);
    }

    public void delete(Long id) {
        Invoice invoice = repository.findById(id).orElse(null);
        if (invoice != null) {
            List<com.avo.entities.DossierExpense> linkedExpenses = dossierExpenseRepository.findByInvoiceIdOrdered(id);
            for (com.avo.entities.DossierExpense exp : linkedExpenses) {
                exp.setInvoice(null);
                exp.setDisplayOrder(null);
                exp.setStatus(InvoiceDossierServiceStatusEnum.A_FACTURE);
                dossierExpenseRepository.save(exp);
            }
            if (invoice.getInvoiceTimeEntries() != null) {
                for (InvoiceTimeEntry entry : invoice.getInvoiceTimeEntries()) {
                    if (entry.getInvoiceDossierService() != null) {
                        entry.getInvoiceDossierService().setStatus(InvoiceDossierServiceStatusEnum.A_FACTURE);
                        dossierServiceService.saveEntity(entry.getInvoiceDossierService());
                    }
                    timeEntryService.delete(entry.getId());
                }
            }
            repository.deleteById(id);
        }
    }
}
