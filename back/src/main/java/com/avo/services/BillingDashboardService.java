package com.avo.services;

import com.avo.entities.InvoiceDossierServiceStatusEnum;
import com.avo.entities.StatutDossier;
import com.avo.repositories.DossierRepository;
import com.avo.repositories.StatutDossierRepository;
import com.avo.repositories.InvoiceDossierServiceRepository;
import org.springframework.stereotype.Service;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

import com.avo.dtos.UnbilledDossierSummaryDTO;
import com.avo.repositories.UnbilledDossierProjection;
import com.avo.repositories.ClientRepository;
import com.avo.entities.ClientEntity;
import com.avo.entities.ClientPersonnePhysique;
import com.avo.entities.ClientMoral;
import com.avo.entities.Association;
import com.avo.entities.Institution;

@Service
public class BillingDashboardService {

    private final DossierRepository dossierRepository;
    private final StatutDossierRepository statutDossierRepository;
    private final InvoiceDossierServiceRepository invoiceDossierServiceRepository;
    private final ClientRepository clientRepository;
    private final com.avo.repositories.InvoiceRepository invoiceRepository;
    private final org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

    public BillingDashboardService(DossierRepository dossierRepository, 
                                   StatutDossierRepository statutDossierRepository,
                                   InvoiceDossierServiceRepository invoiceDossierServiceRepository,
                                   ClientRepository clientRepository,
                                   com.avo.repositories.InvoiceRepository invoiceRepository,
                                   org.springframework.jdbc.core.JdbcTemplate jdbcTemplate) {
        this.dossierRepository = dossierRepository;
        this.statutDossierRepository = statutDossierRepository;
        this.invoiceDossierServiceRepository = invoiceDossierServiceRepository;
        this.clientRepository = clientRepository;
        this.invoiceRepository = invoiceRepository;
        this.jdbcTemplate = jdbcTemplate;
        // Temporary fix for null statuses
        try {
            jdbcTemplate.update("UPDATE invoice_dossier_services SET status = 'A_FACTURE' WHERE status IS NULL");
        } catch (Exception e) {
            System.err.println("Could not update null statuses: " + e.getMessage());
        }
    }

    public long getActiveClientsCount() {
        Optional<StatutDossier> termineStatutOpt = statutDossierRepository.findByCode("TERMINE");
        
        if (termineStatutOpt.isEmpty()) {
            return dossierRepository.countDistinctClientId();
        }
        
        String termineId = String.valueOf(termineStatutOpt.get().getId());
        return dossierRepository.countDistinctClientIdByStatutIDNotIn(List.of(termineId));
    }

    public long getActiveDossiersCount() {
        Optional<StatutDossier> termineStatutOpt = statutDossierRepository.findByCode("TERMINE");
        
        if (termineStatutOpt.isEmpty()) {
            return dossierRepository.count();
        }
        
        String termineId = String.valueOf(termineStatutOpt.get().getId());
        return dossierRepository.countByStatutIDNotIn(List.of(termineId));
    }

    public long getUnbilledMinutes(java.util.Date startDate, java.util.Date endDate) {
        if (startDate != null && endDate != null) {
            return invoiceDossierServiceRepository.sumNbrOfMinutesByStatusCodesWithDates(Arrays.asList(InvoiceDossierServiceStatusEnum.A_FACTURE), startDate, endDate);
        }
        return invoiceDossierServiceRepository.sumNbrOfMinutesByStatusCodes(Arrays.asList(InvoiceDossierServiceStatusEnum.A_FACTURE));
    }

    public long getBilledMinutes(java.util.Date startDate, java.util.Date endDate) {
        if (startDate != null && endDate != null) {
            java.time.LocalDate start = startDate.toInstant().atZone(java.time.ZoneId.systemDefault()).toLocalDate();
            java.time.LocalDate end = endDate.toInstant().atZone(java.time.ZoneId.systemDefault()).toLocalDate();
            return invoiceRepository.sumBilledMinutesByStatusesWithDates(Arrays.asList(com.avo.entities.InvoiceStatusEnum.PAID), start, end);
        }
        return invoiceRepository.sumBilledMinutesByStatuses(Arrays.asList(com.avo.entities.InvoiceStatusEnum.PAID));
    }

    public double getUnbilledAmountHT(java.util.Date startDate, java.util.Date endDate) {
        Double sum;
        if (startDate != null && endDate != null) {
            sum = invoiceDossierServiceRepository.sumUnbilledAmountHTWithDates(Arrays.asList(InvoiceDossierServiceStatusEnum.A_FACTURE), startDate, endDate);
        } else {
            sum = invoiceDossierServiceRepository.sumUnbilledAmountHT(Arrays.asList(InvoiceDossierServiceStatusEnum.A_FACTURE));
        }
        return sum != null ? sum : 0.0;
    }

    public double getBilledAmountHT(java.util.Date startDate, java.util.Date endDate) {
        java.math.BigDecimal sum;
        if (startDate != null && endDate != null) {
            java.time.LocalDate start = startDate.toInstant().atZone(java.time.ZoneId.systemDefault()).toLocalDate();
            java.time.LocalDate end = endDate.toInstant().atZone(java.time.ZoneId.systemDefault()).toLocalDate();
            sum = invoiceRepository.sumBilledAmountHTByStatusesWithDates(Arrays.asList(com.avo.entities.InvoiceStatusEnum.PAID), start, end);
        } else {
            sum = invoiceRepository.sumBilledAmountHTByStatuses(Arrays.asList(com.avo.entities.InvoiceStatusEnum.PAID));
        }
        return sum != null ? sum.doubleValue() : 0.0;
    }

    public double getBilledAmountTTC(java.util.Date startDate, java.util.Date endDate) {
        return getBilledAmountHT(startDate, endDate) * 1.20;
    }

    public long getPendingMinutes(java.util.Date startDate, java.util.Date endDate) {
        if (startDate != null && endDate != null) {
            java.time.LocalDate start = startDate.toInstant().atZone(java.time.ZoneId.systemDefault()).toLocalDate();
            java.time.LocalDate end = endDate.toInstant().atZone(java.time.ZoneId.systemDefault()).toLocalDate();
            return invoiceRepository.sumBilledMinutesByStatusesWithDates(Arrays.asList(com.avo.entities.InvoiceStatusEnum.DRAFT, com.avo.entities.InvoiceStatusEnum.ISSUED), start, end);
        }
        return invoiceRepository.sumBilledMinutesByStatuses(Arrays.asList(com.avo.entities.InvoiceStatusEnum.DRAFT, com.avo.entities.InvoiceStatusEnum.ISSUED));
    }

    public double getPendingAmountHT(java.util.Date startDate, java.util.Date endDate) {
        java.math.BigDecimal sum;
        if (startDate != null && endDate != null) {
            java.time.LocalDate start = startDate.toInstant().atZone(java.time.ZoneId.systemDefault()).toLocalDate();
            java.time.LocalDate end = endDate.toInstant().atZone(java.time.ZoneId.systemDefault()).toLocalDate();
            sum = invoiceRepository.sumBilledAmountHTByStatusesWithDates(Arrays.asList(com.avo.entities.InvoiceStatusEnum.DRAFT, com.avo.entities.InvoiceStatusEnum.ISSUED), start, end);
        } else {
            sum = invoiceRepository.sumBilledAmountHTByStatuses(Arrays.asList(com.avo.entities.InvoiceStatusEnum.DRAFT, com.avo.entities.InvoiceStatusEnum.ISSUED));
        }
        return sum != null ? sum.doubleValue() : 0.0;
    }

    public double getPendingAmountTTC(java.util.Date startDate, java.util.Date endDate) {
        return getPendingAmountHT(startDate, endDate) * 1.20;
    }

    public long getCancelledMinutes(java.util.Date startDate, java.util.Date endDate) {
        if (startDate != null && endDate != null) {
            java.time.LocalDate start = startDate.toInstant().atZone(java.time.ZoneId.systemDefault()).toLocalDate();
            java.time.LocalDate end = endDate.toInstant().atZone(java.time.ZoneId.systemDefault()).toLocalDate();
            return invoiceRepository.sumBilledMinutesByStatusesWithDates(Arrays.asList(com.avo.entities.InvoiceStatusEnum.CANCELLED, com.avo.entities.InvoiceStatusEnum.WRITTEN_OFF), start, end);
        }
        return invoiceRepository.sumBilledMinutesByStatuses(Arrays.asList(com.avo.entities.InvoiceStatusEnum.CANCELLED, com.avo.entities.InvoiceStatusEnum.WRITTEN_OFF));
    }

    public double getCancelledAmountHT(java.util.Date startDate, java.util.Date endDate) {
        java.math.BigDecimal sum;
        if (startDate != null && endDate != null) {
            java.time.LocalDate start = startDate.toInstant().atZone(java.time.ZoneId.systemDefault()).toLocalDate();
            java.time.LocalDate end = endDate.toInstant().atZone(java.time.ZoneId.systemDefault()).toLocalDate();
            sum = invoiceRepository.sumBilledAmountHTByStatusesWithDates(Arrays.asList(com.avo.entities.InvoiceStatusEnum.CANCELLED, com.avo.entities.InvoiceStatusEnum.WRITTEN_OFF), start, end);
        } else {
            sum = invoiceRepository.sumBilledAmountHTByStatuses(Arrays.asList(com.avo.entities.InvoiceStatusEnum.CANCELLED, com.avo.entities.InvoiceStatusEnum.WRITTEN_OFF));
        }
        return sum != null ? sum.doubleValue() : 0.0;
    }

    public double getCancelledAmountTTC(java.util.Date startDate, java.util.Date endDate) {
        return getCancelledAmountHT(startDate, endDate) * 1.20;
    }

    public double getUnbilledAmountTTC(java.util.Date startDate, java.util.Date endDate) {
        double ht = getUnbilledAmountHT(startDate, endDate);
        // Assuming a standard 20% TVA rate for the dashboard estimate
        return ht * 1.20;
    }

    public List<UnbilledDossierSummaryDTO> getUnbilledDossiersSummary(java.util.Date startDate, java.util.Date endDate) {
        List<UnbilledDossierProjection> projections;
        if (startDate != null && endDate != null) {
            projections = invoiceDossierServiceRepository.getUnbilledDossiersSummaryWithDates(Arrays.asList(InvoiceDossierServiceStatusEnum.A_FACTURE), startDate, endDate);
        } else {
            projections = invoiceDossierServiceRepository.getUnbilledDossiersSummary(Arrays.asList(InvoiceDossierServiceStatusEnum.A_FACTURE));
        }
        
        return projections.stream().map(p -> {
            String clientName = "Inconnu";
            if (p.getClientId() != null) {
                ClientEntity client = clientRepository.findById(p.getClientId()).orElse(null);
                if (client != null) {
                    if (client instanceof ClientPersonnePhysique) {
                        clientName = ((ClientPersonnePhysique) client).getNom() + " " + ((ClientPersonnePhysique) client).getPrenom();
                    } else if (client instanceof ClientMoral) {
                        clientName = ((ClientMoral) client).getNomCommercial();
                    } else if (client instanceof Association) {
                        clientName = ((Association) client).getNom();
                    } else if (client instanceof Institution) {
                        clientName = ((Institution) client).getNom();
                    }
                }
            }
            boolean isAj = false;
            String ajRef = null;
            if (p.getDossierId() != null) {
                com.avo.entities.Dossier dos = dossierRepository.findById(p.getDossierId()).orElse(null);
                if (dos != null) {
                    isAj = dos.isAssistanceJudiciaire();
                    ajRef = dos.getReferenceAssistanceJudiciaire();
                }
            }
            return new UnbilledDossierSummaryDTO(
                p.getDossierId(),
                p.getDossierTitre(),
                p.getReferenceInterne(),
                p.getClientId(),
                clientName,
                p.getUnbilledMinutes() != null ? p.getUnbilledMinutes() : 0,
                p.getUnbilledAmountHT() != null ? p.getUnbilledAmountHT() : 0.0,
                isAj,
                ajRef
            );
        }).collect(Collectors.toList());
    }

    public com.avo.dtos.VatSummaryDTO getVatSummary(java.time.LocalDate startDate, java.time.LocalDate endDate, String regime) {
        String normalizedRegime = "PAID".equalsIgnoreCase(regime) ? "PAID" : "ISSUED";
        List<com.avo.entities.InvoiceStatusEnum> statuses = "PAID".equals(normalizedRegime)
                ? List.of(com.avo.entities.InvoiceStatusEnum.PAID)
                : List.of(
                    com.avo.entities.InvoiceStatusEnum.ISSUED,
                    com.avo.entities.InvoiceStatusEnum.PARTIALLY_PAID,
                    com.avo.entities.InvoiceStatusEnum.PAID,
                    com.avo.entities.InvoiceStatusEnum.OVERDUE
                );

        List<com.avo.entities.Invoice> invoices = invoiceRepository.findForVatSummary(statuses, startDate, endDate);

        long invoicesCount = 0;
        long creditNotesCount = 0;
        java.math.BigDecimal totalBaseHT = java.math.BigDecimal.ZERO;
        java.math.BigDecimal totalVat = java.math.BigDecimal.ZERO;
        java.math.BigDecimal totalTTC = java.math.BigDecimal.ZERO;

        java.util.Map<java.math.BigDecimal, com.avo.dtos.VatSummaryDTO.VatRateBreakdownDTO> byRateMap =
                new java.util.TreeMap<>(java.util.Comparator.reverseOrder());
        List<com.avo.dtos.VatSummaryDTO.VatEntryDTO> entries = new java.util.ArrayList<>();

        for (com.avo.entities.Invoice inv : invoices) {
            boolean isCreditNote = "CREDIT_NOTE".equalsIgnoreCase(inv.getInvoiceType());
            if (isCreditNote) {
                creditNotesCount++;
            } else {
                invoicesCount++;
            }

            java.math.BigDecimal sign = isCreditNote ? java.math.BigDecimal.valueOf(-1) : java.math.BigDecimal.ONE;
            java.math.BigDecimal rate = inv.getTaxRate() != null
                    ? inv.getTaxRate().setScale(2, java.math.RoundingMode.HALF_UP)
                    : java.math.BigDecimal.ZERO.setScale(2, java.math.RoundingMode.HALF_UP);
            java.math.BigDecimal rawHt = inv.getSubtotalAmount() != null ? inv.getSubtotalAmount() : java.math.BigDecimal.ZERO;
            java.math.BigDecimal rawTtc = inv.getTotalAmount();
            if (rawTtc == null || (rawTtc.compareTo(java.math.BigDecimal.ZERO) == 0 && rawHt.compareTo(java.math.BigDecimal.ZERO) != 0)) {
                java.math.BigDecimal computedVat = rawHt.multiply(rate)
                        .divide(java.math.BigDecimal.valueOf(100), 2, java.math.RoundingMode.HALF_UP);
                rawTtc = rawHt.add(computedVat);
            }
            java.math.BigDecimal rawVat = rawTtc.subtract(rawHt);

            java.math.BigDecimal ht = rawHt.multiply(sign).setScale(2, java.math.RoundingMode.HALF_UP);
            java.math.BigDecimal vat = rawVat.multiply(sign).setScale(2, java.math.RoundingMode.HALF_UP);
            java.math.BigDecimal ttc = rawTtc.multiply(sign).setScale(2, java.math.RoundingMode.HALF_UP);

            totalBaseHT = totalBaseHT.add(ht);
            totalVat = totalVat.add(vat);
            totalTTC = totalTTC.add(ttc);

            com.avo.dtos.VatSummaryDTO.VatRateBreakdownDTO bucket = byRateMap.computeIfAbsent(
                    rate,
                    r -> new com.avo.dtos.VatSummaryDTO.VatRateBreakdownDTO(
                            r, 0L, java.math.BigDecimal.ZERO, java.math.BigDecimal.ZERO, java.math.BigDecimal.ZERO)
            );
            bucket.setDocumentCount(bucket.getDocumentCount() + 1);
            bucket.setBaseHT(bucket.getBaseHT().add(ht));
            bucket.setVatAmount(bucket.getVatAmount().add(vat));
            bucket.setTotalTTC(bucket.getTotalTTC().add(ttc));

            String clientName = resolveInvoiceRecipientOrClientName(inv);
            String dossierRef = inv.getDossier() != null && inv.getDossier().getReferenceInterne() != null
                    ? inv.getDossier().getReferenceInterne()
                    : "";

            entries.add(new com.avo.dtos.VatSummaryDTO.VatEntryDTO(
                    inv.getId(),
                    inv.getNumeroFacture(),
                    isCreditNote ? "CREDIT_NOTE" : "FACTURE",
                    inv.getStatus() != null ? inv.getStatus().name() : "",
                    inv.getIssueDate(),
                    clientName,
                    dossierRef,
                    ht,
                    rate,
                    vat,
                    ttc
            ));
        }

        return new com.avo.dtos.VatSummaryDTO(
                startDate,
                endDate,
                normalizedRegime,
                invoicesCount,
                creditNotesCount,
                totalBaseHT.setScale(2, java.math.RoundingMode.HALF_UP),
                totalVat.setScale(2, java.math.RoundingMode.HALF_UP),
                totalTTC.setScale(2, java.math.RoundingMode.HALF_UP),
                new java.util.ArrayList<>(byRateMap.values()),
                entries
        );
    }

    public byte[] exportVatSummaryCsv(java.time.LocalDate startDate, java.time.LocalDate endDate, String regime) {
        com.avo.dtos.VatSummaryDTO summary = getVatSummary(startDate, endDate, regime);
        StringBuilder sb = new StringBuilder();
        // UTF-8 BOM for French Excel compatibility
        sb.append('\uFEFF');
        sb.append("Récapitulatif de la TVA collectée\r\n");
        sb.append("Période;")
          .append(startDate != null ? startDate.toString() : "Début")
          .append(" au ")
          .append(endDate != null ? endDate.toString() : "Aujourd'hui")
          .append("\r\n");
        sb.append("Régime;")
          .append("PAID".equals(summary.getRegime()) ? "TVA sur les encaissements (Factures payées)" : "TVA sur les débits (Factures émises)")
          .append("\r\n\r\n");

        sb.append("Ventilation par taux de TVA\r\n");
        sb.append("Taux TVA (%);Nombre de documents;Base HT nette;TVA collectée nette;Total TTC net\r\n");
        for (com.avo.dtos.VatSummaryDTO.VatRateBreakdownDTO row : summary.getByRate()) {
            sb.append(formatDecimalFr(row.getTaxRate())).append(';')
              .append(row.getDocumentCount()).append(';')
              .append(formatDecimalFr(row.getBaseHT())).append(';')
              .append(formatDecimalFr(row.getVatAmount())).append(';')
              .append(formatDecimalFr(row.getTotalTTC())).append("\r\n");
        }
        sb.append("TOTAL NET;")
          .append(summary.getTotalInvoicesCount() + summary.getTotalCreditNotesCount()).append(';')
          .append(formatDecimalFr(summary.getTotalBaseHT())).append(';')
          .append(formatDecimalFr(summary.getTotalVatCollected())).append(';')
          .append(formatDecimalFr(summary.getTotalTTC())).append("\r\n\r\n");

        sb.append("Journal détaillé des factures et notes de crédit\r\n");
        sb.append("Date;N° Document;Type;Statut;Client / Destinataire;Réf. Dossier;Base HT;Taux TVA (%);Montant TVA;Total TTC\r\n");
        for (com.avo.dtos.VatSummaryDTO.VatEntryDTO e : summary.getEntries()) {
            sb.append(e.getIssueDate() != null ? e.getIssueDate().toString() : "").append(';')
              .append(escapeCsv(e.getNumeroFacture())).append(';')
              .append("CREDIT_NOTE".equals(e.getInvoiceType()) ? "Note de crédit" : "Facture").append(';')
              .append(escapeCsv(e.getStatus())).append(';')
              .append(escapeCsv(e.getClientName())).append(';')
              .append(escapeCsv(e.getDossierRef())).append(';')
              .append(formatDecimalFr(e.getBaseHT())).append(';')
              .append(formatDecimalFr(e.getTaxRate())).append(';')
              .append(formatDecimalFr(e.getVatAmount())).append(';')
              .append(formatDecimalFr(e.getTotalTTC())).append("\r\n");
        }

        return sb.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8);
    }

    private String resolveInvoiceRecipientOrClientName(com.avo.entities.Invoice inv) {
        if (inv.getRecipientName() != null && !inv.getRecipientName().isBlank()
                && inv.getRecipientType() != null && !"CLIENT".equalsIgnoreCase(inv.getRecipientType())) {
            String firstLine = inv.getRecipientName().split("\\r?\\n")[0].trim();
            if (!firstLine.isEmpty()) {
                return firstLine;
            }
        }
        if (inv.getDossier() != null && inv.getDossier().getClient() != null) {
            ClientEntity client = inv.getDossier().getClient();
            if (client instanceof ClientPersonnePhysique pp) {
                return ((pp.getNom() != null ? pp.getNom() : "") + " " + (pp.getPrenom() != null ? pp.getPrenom() : "")).trim();
            } else if (client instanceof ClientMoral cm) {
                return cm.getNomCommercial() != null ? cm.getNomCommercial() : "";
            } else if (client instanceof Association a) {
                return a.getNom() != null ? a.getNom() : "";
            } else if (client instanceof Institution inst) {
                return inst.getNom() != null ? inst.getNom() : "";
            }
        }
        return "Inconnu";
    }

    private String formatDecimalFr(java.math.BigDecimal value) {
        if (value == null) return "0,00";
        return value.setScale(2, java.math.RoundingMode.HALF_UP).toPlainString().replace('.', ',');
    }

    private String escapeCsv(String value) {
        if (value == null) return "";
        String cleaned = value.replace("\r", " ").replace("\n", " ");
        if (cleaned.contains(";") || cleaned.contains("\"")) {
            return "\"" + cleaned.replace("\"", "\"\"") + "\"";
        }
        return cleaned;
    }

    public com.avo.dtos.PrestationTrackingDTO getPrestationTracking(java.time.LocalDate startDate,
                                                                    java.time.LocalDate endDate,
                                                                    Long lawyerId,
                                                                    String statusStr) {
        return getPrestationTracking(startDate, endDate, lawyerId, statusStr, null);
    }

    public com.avo.dtos.PrestationTrackingDTO getPrestationTracking(java.time.LocalDate startDate,
                                                                    java.time.LocalDate endDate,
                                                                    Long lawyerId,
                                                                    String statusStr,
                                                                    Boolean assistanceJudiciaireOnly) {
        InvoiceDossierServiceStatusEnum statusEnum = null;
        if (statusStr != null && !statusStr.isBlank() && !"ALL".equalsIgnoreCase(statusStr)) {
            try {
                statusEnum = InvoiceDossierServiceStatusEnum.valueOf(statusStr.trim().toUpperCase());
            } catch (IllegalArgumentException ignored) {}
        }

        List<com.avo.entities.InvoiceDossierService> all = invoiceDossierServiceRepository.findForTracking(lawyerId, statusEnum);

        long totalCount = 0;
        long totalMinutes = 0;
        long unbilledMinutes = 0;
        long billedMinutes = 0;
        java.math.BigDecimal totalAmountHT = java.math.BigDecimal.ZERO;

        java.util.Map<String, com.avo.dtos.PrestationTrackingDTO.LawyerPrestationSummaryDTO> lawyerMap = new java.util.LinkedHashMap<>();
        List<com.avo.dtos.PrestationTrackingDTO.PrestationTrackingItemDTO> items = new java.util.ArrayList<>();

        for (com.avo.entities.InvoiceDossierService s : all) {
            java.time.LocalDate effDate = s.getServiceDate();
            if (effDate == null && s.getCreationDate() != null) {
                effDate = s.getCreationDate().toInstant().atZone(java.time.ZoneId.systemDefault()).toLocalDate();
            }
            if (startDate != null && (effDate == null || effDate.isBefore(startDate))) continue;
            if (endDate != null && (effDate == null || effDate.isAfter(endDate))) continue;
            boolean isAj = s.getDossier() != null && s.getDossier().isAssistanceJudiciaire();
            if (Boolean.TRUE.equals(assistanceJudiciaireOnly) && !isAj) continue;

            int mins = s.getNbrOfMinutes();
            java.math.BigDecimal price5 = (s.getInvoiceTypeOfService() != null && s.getInvoiceTypeOfService().getPrice5min() != null)
                    ? s.getInvoiceTypeOfService().getPrice5min()
                    : java.math.BigDecimal.ZERO;
            java.math.BigDecimal amt = price5.multiply(java.math.BigDecimal.valueOf(mins))
                    .divide(java.math.BigDecimal.valueOf(5), 2, java.math.RoundingMode.HALF_UP);

            boolean isBilled = InvoiceDossierServiceStatusEnum.FACTUREE.equals(s.getStatus());
            boolean isUnbilled = InvoiceDossierServiceStatusEnum.A_FACTURE.equals(s.getStatus());

            totalCount++;
            totalMinutes += mins;
            if (isBilled) billedMinutes += mins;
            if (isUnbilled) unbilledMinutes += mins;
            totalAmountHT = totalAmountHT.add(amt);

            com.avo.entities.AppUser actor = s.getDoneBy() != null ? s.getDoneBy() : s.getCreatedBy();
            Long actorId = actor != null ? actor.getId() : null;
            String actorName = formatAppUserName(actor);
            String actorKey = actorId != null ? ("ID_" + actorId) : "UNASSIGNED";

            com.avo.dtos.PrestationTrackingDTO.LawyerPrestationSummaryDTO lBucket = lawyerMap.computeIfAbsent(
                    actorKey,
                    k -> new com.avo.dtos.PrestationTrackingDTO.LawyerPrestationSummaryDTO(
                            actorId, actorName, 0L, 0L, 0L, 0L, java.math.BigDecimal.ZERO)
            );
            lBucket.setPrestationCount(lBucket.getPrestationCount() + 1);
            lBucket.setTotalMinutes(lBucket.getTotalMinutes() + mins);
            if (isUnbilled) lBucket.setUnbilledMinutes(lBucket.getUnbilledMinutes() + mins);
            if (isBilled) lBucket.setBilledMinutes(lBucket.getBilledMinutes() + mins);
            lBucket.setTotalAmountHT(lBucket.getTotalAmountHT().add(amt));

            String clientName = "Inconnu";
            if (s.getDossier() != null && s.getDossier().getClient() != null) {
                ClientEntity c = s.getDossier().getClient();
                if (c instanceof ClientPersonnePhysique pp) {
                    clientName = ((pp.getNom() != null ? pp.getNom() : "") + " " + (pp.getPrenom() != null ? pp.getPrenom() : "")).trim();
                } else if (c instanceof ClientMoral cm) {
                    clientName = cm.getNomCommercial() != null ? cm.getNomCommercial() : "";
                } else if (c instanceof Association a) {
                    clientName = a.getNom() != null ? a.getNom() : "";
                } else if (c instanceof Institution inst) {
                    clientName = inst.getNom() != null ? inst.getNom() : "";
                }
            }

            items.add(new com.avo.dtos.PrestationTrackingDTO.PrestationTrackingItemDTO(
                    s.getId(),
                    effDate,
                    s.getCreationDate(),
                    s.getDossier() != null ? s.getDossier().getId() : null,
                    s.getDossier() != null ? s.getDossier().getReferenceInterne() : "",
                    s.getDossier() != null ? s.getDossier().getTitre() : "",
                    clientName,
                    s.getInvoiceTypeOfService() != null ? s.getInvoiceTypeOfService().getCode() : "",
                    s.getInvoiceTypeOfService() != null ? s.getInvoiceTypeOfService().getDescription() : "",
                    s.getInfo() != null ? s.getInfo() : "",
                    mins,
                    amt,
                    s.getStatus() != null ? s.getStatus().name() : "",
                    s.getDoneBy() != null ? s.getDoneBy().getId() : null,
                    s.getDoneBy() != null ? formatAppUserName(s.getDoneBy()) : null,
                    s.getCreatedBy() != null ? s.getCreatedBy().getId() : null,
                    s.getCreatedBy() != null ? formatAppUserName(s.getCreatedBy()) : null,
                    isAj,
                    s.getDossier() != null ? s.getDossier().getReferenceAssistanceJudiciaire() : null
            ));
        }

        List<com.avo.dtos.PrestationTrackingDTO.LawyerPrestationSummaryDTO> byLawyer = new java.util.ArrayList<>(lawyerMap.values());
        byLawyer.sort((a, b) -> Long.compare(b.getTotalMinutes(), a.getTotalMinutes()));

        return new com.avo.dtos.PrestationTrackingDTO(
                totalCount,
                totalMinutes,
                unbilledMinutes,
                billedMinutes,
                totalAmountHT.setScale(2, java.math.RoundingMode.HALF_UP),
                byLawyer,
                items
        );
    }

    public byte[] exportPrestationTrackingCsv(java.time.LocalDate startDate,
                                              java.time.LocalDate endDate,
                                              Long lawyerId,
                                              String statusStr) {
        return exportPrestationTrackingCsv(startDate, endDate, lawyerId, statusStr, null);
    }

    public byte[] exportPrestationTrackingCsv(java.time.LocalDate startDate,
                                              java.time.LocalDate endDate,
                                              Long lawyerId,
                                              String statusStr,
                                              Boolean assistanceJudiciaireOnly) {
        com.avo.dtos.PrestationTrackingDTO data = getPrestationTracking(startDate, endDate, lawyerId, statusStr, assistanceJudiciaireOnly);
        StringBuilder sb = new StringBuilder();
        sb.append('\uFEFF');
        sb.append("Suivi des prestations par avocat\r\n");
        sb.append("Période;")
          .append(startDate != null ? startDate.toString() : "Début")
          .append(" au ")
          .append(endDate != null ? endDate.toString() : "Aujourd'hui")
          .append("\r\n\r\n");

        sb.append("Date prestation;Avocat (Réalisé par);Saisi par;Réf. Dossier;Dossier;Client;Assistance Judiciaire;Réf. AJ;Code;Type de prestation;Détails;Durée (min);Montant HT;Statut\r\n");
        for (com.avo.dtos.PrestationTrackingDTO.PrestationTrackingItemDTO item : data.getItems()) {
            sb.append(item.getServiceDate() != null ? item.getServiceDate().toString() : "").append(';')
              .append(escapeCsv(item.getDoneByName() != null ? item.getDoneByName() : (item.getCreatedByName() != null ? item.getCreatedByName() : "Non attribué"))).append(';')
              .append(escapeCsv(item.getCreatedByName())).append(';')
              .append(escapeCsv(item.getDossierRef())).append(';')
              .append(escapeCsv(item.getDossierTitre())).append(';')
              .append(escapeCsv(item.getClientName())).append(';')
              .append(item.isAssistanceJudiciaire() ? "Oui" : "Non").append(';')
              .append(escapeCsv(item.getReferenceAssistanceJudiciaire())).append(';')
              .append(escapeCsv(item.getTypeCode())).append(';')
              .append(escapeCsv(item.getTypeDescription())).append(';')
              .append(escapeCsv(item.getInfo())).append(';')
              .append(item.getNbrOfMinutes()).append(';')
              .append(formatDecimalFr(item.getAmountHT())).append(';')
              .append(escapeCsv(item.getStatus())).append("\r\n");
        }
        return sb.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8);
    }

    private String formatAppUserName(com.avo.entities.AppUser user) {
        if (user == null) return "Non attribué";
        String full = ((user.getFirstName() != null ? user.getFirstName() : "") + " " +
                (user.getLastName() != null ? user.getLastName() : "")).trim();
        if (!full.isEmpty()) return full;
        return user.getUsername() != null ? user.getUsername() : (user.getEmail() != null ? user.getEmail() : "Utilisateur #" + user.getId());
    }
}
