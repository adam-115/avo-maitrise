package com.avo.repositories;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.querydsl.QuerydslPredicateExecutor;
import org.springframework.stereotype.Repository;

import com.avo.entities.UBO;

@Repository
public interface UBORepository extends JpaRepository<UBO, Long> , QuerydslPredicateExecutor<UBO> {
    List<UBO> findByClientMoralId(Long clientMoralId);

    @org.springframework.data.jpa.repository.Query("SELECT u FROM UBO u WHERE u.clientMoral IS NOT NULL AND u.clientMoral.deleted = false")
    org.springframework.data.domain.Page<UBO> findActiveClientUbos(org.springframework.data.domain.Pageable pageable);

    @org.springframework.data.jpa.repository.Query(
        value = "SELECT new com.avo.dtos.UBODTO(u.id, u.fullName, u.dateOfBirth, u.nationality, u.roleInCompany, u.percentageOfOwnership, u.amlAnalysisStatus, u.amlTargetEntityName, cm.id) " +
                "FROM UBO u JOIN u.clientMoral cm WHERE cm.deleted = false",
        countQuery = "SELECT COUNT(u) FROM UBO u JOIN u.clientMoral cm WHERE cm.deleted = false"
    )
    org.springframework.data.domain.Page<com.avo.dtos.UBODTO> findActiveClientUboDtos(org.springframework.data.domain.Pageable pageable);
}
