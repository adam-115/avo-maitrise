package com.avo.services;

import java.util.ArrayList;
import java.util.List;

import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.avo.dtos.ClientPersonnePhysiqueDTO;
import com.avo.dtos.DocumentDTO;
import com.avo.entities.ClientPersonnePhysique;
import com.avo.entities.DocumentType;
import com.avo.mappers.ClientPersonnePhysiqueMapper;
import com.avo.repositories.PersonnePhysiqueRepository;
import com.querydsl.core.types.Predicate;

@Service
@Slf4j
public class PersonnePhysiqueService {

    private final PersonnePhysiqueRepository repository;
    private final ClientPersonnePhysiqueMapper mapper;
    private final DocumentService documentService;

    public PersonnePhysiqueService(PersonnePhysiqueRepository repository,
            ClientPersonnePhysiqueMapper mapper,
            DocumentService documentService) {
        this.repository = repository;
        this.mapper = mapper;
        this.documentService = documentService;
    }

    public Page<ClientPersonnePhysiqueDTO> findAll(Pageable pageable) {
        log.info("[ENTER] Executing findAll");
        return repository.findAll(pageable).map(mapper::toDto);
    }

    public Page<ClientPersonnePhysiqueDTO> search(Predicate predicate, Pageable pageable) {
        log.info("[ENTER] Executing search");
        return repository.findAll(predicate, pageable).map(mapper::toDto);
    }

    public ClientPersonnePhysiqueDTO findById(Long id) {
        log.info("[ENTER] Executing findById");
        return repository.findById(id).map(mapper::toDto).orElse(null);
    }

    @Transactional
    public ClientPersonnePhysiqueDTO create(ClientPersonnePhysiqueDTO dto) {
        log.info("[ENTER] Executing create");
        List<DocumentDTO> incomingDocs = dto.getDocuments();
        dto.setDocuments(null);

        ClientPersonnePhysique entity = mapper.toEntity(dto);
        entity.linkChildren();
        ClientPersonnePhysique saved = repository.save(entity);

        List<DocumentDTO> uploadedDocs = new ArrayList<>();
        if (incomingDocs != null && !incomingDocs.isEmpty()) {
            for (DocumentDTO docDto : incomingDocs) {
                docDto.setClientId(saved.getId());
                docDto.setTypeDocument(DocumentType.CLIENT);
                uploadedDocs.add(documentService.create(docDto));
            }
        }

        ClientPersonnePhysiqueDTO result = mapper.toDto(saved);
        result.setDocuments(uploadedDocs);
        return result;
    }

    @Transactional
    public ClientPersonnePhysiqueDTO update(ClientPersonnePhysiqueDTO dto) {
        log.info("[ENTER] Executing update");
        ClientPersonnePhysique existing = repository.findById(dto.getId())
                .orElseThrow(() -> new RuntimeException("Client not found"));

        List<DocumentDTO> newDocsToUpload = new ArrayList<>();
        if (dto.getDocuments() != null) {
            List<DocumentDTO> existingDocsOnly = new ArrayList<>();
            for (DocumentDTO docDto : dto.getDocuments()) {
                if (docDto.getId() == null && docDto.getFileData() != null && !docDto.getFileData().isBlank()) {
                    newDocsToUpload.add(docDto);
                } else {
                    existingDocsOnly.add(docDto);
                }
            }
            dto.setDocuments(existingDocsOnly);
        }

        ClientPersonnePhysique incoming = mapper.toEntity(dto);
        existing.updateFieldsFrom(incoming);
        existing.linkChildren();
        ClientPersonnePhysique saved = repository.save(existing);

        for (DocumentDTO docDto : newDocsToUpload) {
            docDto.setClientId(saved.getId());
            docDto.setTypeDocument(DocumentType.CLIENT);
            documentService.create(docDto);
        }

        return mapper.toDto(repository.findById(saved.getId()).orElse(saved));
    }
    
    public void delete(Long id) {
        log.info("[ENTER] Executing delete");
        repository.deleteById(id);
    }
}
