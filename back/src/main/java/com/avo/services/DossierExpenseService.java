package com.avo.services;

import java.io.InputStream;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.avo.dtos.DossierExpenseDTO;
import com.avo.entities.Dossier;
import com.avo.entities.DossierExpense;
import com.avo.entities.InvoiceDossierServiceStatusEnum;
import com.avo.mappers.DossierExpenseMapper;
import com.avo.repositories.DossierExpenseRepository;
import com.avo.repositories.DossierRepository;

@Service
public class DossierExpenseService {

    private final DossierExpenseRepository expenseRepository;
    private final DossierRepository dossierRepository;
    private final DossierExpenseMapper expenseMapper;
    private final MinioService minioService;

    public DossierExpenseService(DossierExpenseRepository expenseRepository,
                                 DossierRepository dossierRepository,
                                 DossierExpenseMapper expenseMapper,
                                 MinioService minioService) {
        this.expenseRepository = expenseRepository;
        this.dossierRepository = dossierRepository;
        this.expenseMapper = expenseMapper;
        this.minioService = minioService;
    }

    public List<DossierExpenseDTO> findByDossier(Long dossierId) {
        return expenseRepository.findByDossierIdOrderByExpenseDateDescIdDesc(dossierId)
                .stream()
                .map(expenseMapper::toDto)
                .collect(Collectors.toList());
    }

    public List<DossierExpenseDTO> findUnbilledBillableByDossier(Long dossierId) {
        return expenseRepository.findByDossierIdAndStatusAndBillableTrueOrderByExpenseDateDescIdDesc(
                        dossierId, InvoiceDossierServiceStatusEnum.A_FACTURE)
                .stream()
                .map(expenseMapper::toDto)
                .collect(Collectors.toList());
    }

    public List<DossierExpenseDTO> findByInvoice(Long invoiceId) {
        return expenseRepository.findByInvoiceIdOrderByExpenseDateAscIdAsc(invoiceId)
                .stream()
                .map(expenseMapper::toDto)
                .collect(Collectors.toList());
    }

    public List<DossierExpenseDTO> findForReimbursement(String paidByType, String paidByUserId,
                                                        String reimbursementStatus,
                                                        LocalDate startDate, LocalDate endDate) {
        String pType = (paidByType != null && !paidByType.isBlank() && !"ALL".equalsIgnoreCase(paidByType)) ? paidByType : null;
        String pUser = (paidByUserId != null && !paidByUserId.isBlank() && !"ALL".equalsIgnoreCase(paidByUserId)) ? paidByUserId : null;
        String rStatus = (reimbursementStatus != null && !reimbursementStatus.isBlank() && !"ALL".equalsIgnoreCase(reimbursementStatus)) ? reimbursementStatus : null;
        return expenseRepository.findForReimbursement(pType, pUser, rStatus, startDate, endDate)
                .stream()
                .map(expenseMapper::toDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public DossierExpenseDTO create(DossierExpenseDTO dto) {
        if (dto.getDossierId() == null) {
            throw new IllegalArgumentException("Le dossier est obligatoire.");
        }
        Dossier dossier = dossierRepository.findById(dto.getDossierId())
                .orElseThrow(() -> new IllegalArgumentException("Dossier introuvable : " + dto.getDossierId()));

        DossierExpense entity = expenseMapper.toEntity(dto);
        entity.setId(null);
        entity.setDossier(dossier);
        entity.setStatus(InvoiceDossierServiceStatusEnum.A_FACTURE);
        DossierExpense saved = expenseRepository.save(entity);
        return expenseMapper.toDto(saved);
    }

    @Transactional
    public DossierExpenseDTO update(Long id, DossierExpenseDTO dto) {
        DossierExpense existing = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Note de frais introuvable : " + id));

        if (existing.getInvoice() != null) {
            throw new IllegalStateException("Impossible de modifier une note de frais déjà incluse dans une facture.");
        }

        existing.setExpenseDate(dto.getExpenseDate() != null ? dto.getExpenseDate() : existing.getExpenseDate());
        existing.setCategory(dto.getCategory() != null ? dto.getCategory() : existing.getCategory());
        existing.setDescription(dto.getDescription() != null ? dto.getDescription() : existing.getDescription());
        existing.setQuantity(dto.getQuantity() != null ? dto.getQuantity() : existing.getQuantity());
        existing.setUnitAmount(dto.getUnitAmount() != null ? dto.getUnitAmount() : existing.getUnitAmount());
        existing.setVatApplicable(dto.getVatApplicable() != null ? dto.getVatApplicable() : existing.getVatApplicable());
        existing.setBillable(dto.getBillable() != null ? dto.getBillable() : existing.getBillable());
        if (dto.getPaidByType() != null) {
            existing.setPaidByType(dto.getPaidByType());
        }
        existing.setPaidByUserId(dto.getPaidByUserId());
        existing.setPaidByUserName(dto.getPaidByUserName());
        existing.setInvoiceTitle(dto.getInvoiceTitle() != null && !dto.getInvoiceTitle().isBlank() ? dto.getInvoiceTitle().trim() : null);
        existing.setInvoiceDescription(dto.getInvoiceDescription() != null && !dto.getInvoiceDescription().isBlank() ? dto.getInvoiceDescription().trim() : null);
        if (dto.getShowCategoryOnInvoice() != null) {
            existing.setShowCategoryOnInvoice(dto.getShowCategoryOnInvoice());
        }
        if (dto.getShowDescriptionOnInvoice() != null) {
            existing.setShowDescriptionOnInvoice(dto.getShowDescriptionOnInvoice());
        }
        if (dto.getShowQuantityOnInvoice() != null) {
            existing.setShowQuantityOnInvoice(dto.getShowQuantityOnInvoice());
        }
        // Si une note de frais refusée est modifiée par l'avocat, elle est automatiquement resoumise pour validation
        if ("REJECTED".equalsIgnoreCase(existing.getReimbursementStatus())
                && !"CABINET".equalsIgnoreCase(existing.getPaidByType())) {
            existing.setReimbursementStatus("PENDING_APPROVAL");
            existing.setWorkflowComment(null);
            existing.setReviewedBy(null);
            existing.setReviewedAt(null);
        }

        DossierExpense saved = expenseRepository.save(existing);
        return expenseMapper.toDto(saved);
    }

    @Transactional
    public void delete(Long id) {
        DossierExpense existing = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Note de frais introuvable : " + id));
        if (existing.getInvoice() != null) {
            throw new IllegalStateException("Impossible de supprimer une note de frais déjà incluse dans une facture.");
        }
        if (existing.getReceiptObjectName() != null && !existing.getReceiptObjectName().isBlank()) {
            minioService.deleteFile(existing.getReceiptObjectName());
        }
        expenseRepository.delete(existing);
    }

    @Transactional
    public DossierExpenseDTO uploadReceipt(Long id, MultipartFile file) {
        DossierExpense existing = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Note de frais introuvable : " + id));
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Le fichier justificatif est vide.");
        }
        try {
            if (existing.getReceiptObjectName() != null && !existing.getReceiptObjectName().isBlank()) {
                minioService.deleteFile(existing.getReceiptObjectName());
            }
            String originalFilename = file.getOriginalFilename() != null ? file.getOriginalFilename() : "justificatif";
            String contentType = file.getContentType() != null ? file.getContentType() : "application/octet-stream";
            String objectName = minioService.uploadFile(originalFilename, file.getInputStream(), file.getSize(), contentType);

            existing.setReceiptObjectName(objectName);
            existing.setReceiptFileName(originalFilename);
            existing.setReceiptContentType(contentType);
            return expenseMapper.toDto(expenseRepository.save(existing));
        } catch (Exception e) {
            throw new RuntimeException("Erreur lors de l'upload du justificatif : " + e.getMessage(), e);
        }
    }

    @Transactional
    public DossierExpenseDTO deleteReceipt(Long id) {
        DossierExpense existing = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Note de frais introuvable : " + id));
        if (existing.getReceiptObjectName() != null && !existing.getReceiptObjectName().isBlank()) {
            minioService.deleteFile(existing.getReceiptObjectName());
        }
        existing.setReceiptObjectName(null);
        existing.setReceiptFileName(null);
        existing.setReceiptContentType(null);
        return expenseMapper.toDto(expenseRepository.save(existing));
    }

    public ReceiptDownload downloadReceipt(Long id) {
        DossierExpense existing = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Note de frais introuvable : " + id));
        if (existing.getReceiptObjectName() == null || existing.getReceiptObjectName().isBlank()) {
            throw new IllegalArgumentException("Aucun justificatif attaché à cette note de frais.");
        }
        InputStream stream = minioService.getFileStream(existing.getReceiptObjectName());
        if (stream == null) {
            throw new RuntimeException("Impossible de récupérer le justificatif depuis le stockage.");
        }
        String fileName = existing.getReceiptFileName() != null ? existing.getReceiptFileName() : "justificatif";
        String contentType = existing.getReceiptContentType() != null ? existing.getReceiptContentType() : "application/octet-stream";
        return new ReceiptDownload(stream, fileName, contentType);
    }

    @Transactional
    public DossierExpenseDTO updateReimbursementStatus(Long id, String status, String comment, String reviewer) {
        DossierExpense existing = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Note de frais introuvable : " + id));
        if ("CABINET".equalsIgnoreCase(existing.getPaidByType())) {
            throw new IllegalStateException("Les frais payés par le cabinet ne suivent pas le workflow de remboursement avocat.");
        }
        String normalized = status != null ? status.trim().toUpperCase() : "PENDING_APPROVAL";
        if ("TO_REIMBURSE".equals(normalized)) {
            normalized = "PENDING_APPROVAL";
        }
        if ("REJECTED".equals(normalized) && (comment == null || comment.isBlank())) {
            throw new IllegalArgumentException("Un motif est obligatoire pour refuser une note de frais.");
        }
        existing.setReimbursementStatus(normalized);
        if ("REIMBURSED".equals(normalized)) {
            existing.setReimbursedAt(LocalDate.now());
        } else {
            existing.setReimbursedAt(null);
        }
        if (comment != null && !comment.isBlank()) {
            existing.setWorkflowComment(comment.trim());
        } else if ("PENDING_APPROVAL".equals(normalized)) {
            existing.setWorkflowComment(null);
        }
        existing.setReviewedBy(reviewer != null && !reviewer.isBlank() ? reviewer : "Responsable");
        existing.setReviewedAt(java.time.LocalDateTime.now());
        return expenseMapper.toDto(expenseRepository.save(existing));
    }

    @Transactional
    public List<DossierExpenseDTO> bulkMarkReimbursed(List<Long> ids, String comment, String reviewer) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        List<DossierExpense> list = expenseRepository.findAllById(ids);
        LocalDate today = LocalDate.now();
        java.time.LocalDateTime now = java.time.LocalDateTime.now();
        String rev = reviewer != null && !reviewer.isBlank() ? reviewer : "Responsable";
        for (DossierExpense exp : list) {
            if (!"CABINET".equalsIgnoreCase(exp.getPaidByType())
                    && !"REJECTED".equalsIgnoreCase(exp.getReimbursementStatus())) {
                exp.setReimbursementStatus("REIMBURSED");
                exp.setReimbursedAt(today);
                if (comment != null && !comment.isBlank()) {
                    exp.setWorkflowComment(comment.trim());
                }
                exp.setReviewedBy(rev);
                exp.setReviewedAt(now);
            }
        }
        return expenseRepository.saveAll(list).stream()
                .map(expenseMapper::toDto)
                .collect(Collectors.toList());
    }

    public record ReceiptDownload(InputStream stream, String fileName, String contentType) {}
}
