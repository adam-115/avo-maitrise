package com.avo.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.querydsl.QuerydslPredicateExecutor;
import org.springframework.data.querydsl.binding.QuerydslBinderCustomizer;
import org.springframework.data.querydsl.binding.QuerydslBindings;
import org.springframework.stereotype.Repository;

import com.avo.entities.QScreeningExecution;
import com.avo.entities.ScreeningExecution;

@Repository
public interface ScreeningExecutionRepository extends JpaRepository<ScreeningExecution, Long>,
        QuerydslPredicateExecutor<ScreeningExecution>, QuerydslBinderCustomizer<QScreeningExecution> {

    @Override
    default void customize(QuerydslBindings bindings, QScreeningExecution root) {
        bindings.bind(root.client.id).first((path, value) -> path.eq(value));
        bindings.bind(root.ubo.id).first((path, value) -> path.eq(value));
    }

    @org.springframework.data.jpa.repository.Query("SELECT e FROM ScreeningExecution e WHERE e.client.id = :clientId")
    org.springframework.data.domain.Page<com.avo.entities.ScreeningExecution> findPageByClientId(@org.springframework.data.repository.query.Param("clientId") Long clientId, org.springframework.data.domain.Pageable pageable);

    @org.springframework.data.jpa.repository.Query("SELECT e FROM ScreeningExecution e WHERE e.ubo.id = :uboId")
    org.springframework.data.domain.Page<com.avo.entities.ScreeningExecution> findPageByUboId(@org.springframework.data.repository.query.Param("uboId") Long uboId, org.springframework.data.domain.Pageable pageable);

    /**
     * Vrai si le client lui-même (hors UBO) a déjà été criblé au moins une fois avec succès.
     * Les exécutions en échec (API indisponible) ne comptent pas comme un criblage.
     */
    @org.springframework.data.jpa.repository.Query("SELECT COUNT(e) > 0 FROM ScreeningExecution e WHERE e.client.id = :clientId AND e.ubo IS NULL AND (e.status IS NULL OR e.status <> com.avo.entities.ScreeningExecutionStatus.FAILED)")
    boolean existsSuccessfulScreeningForClient(@org.springframework.data.repository.query.Param("clientId") Long clientId);

    java.util.Optional<com.avo.entities.ScreeningExecution> findFirstByClientIdOrderByCreatedAtDesc(Long clientId);
    java.util.Optional<com.avo.entities.ScreeningExecution> findFirstByUboIdOrderByCreatedAtDesc(Long uboId);

    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.transaction.annotation.Transactional
    @org.springframework.data.jpa.repository.Query("delete from ScreeningExecution e where e.ubo.id = :uboId")
    void deleteByUboId(@org.springframework.data.repository.query.Param("uboId") Long uboId);

    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.transaction.annotation.Transactional
    @org.springframework.data.jpa.repository.Query("delete from ScreeningExecution e where e.client.id = :clientId")
    void deleteByClientId(@org.springframework.data.repository.query.Param("clientId") Long clientId);

    @org.springframework.data.jpa.repository.Query(
        value = "SELECT e.id, e.createdAt, e.executionMessage, e.status, " +
                "c, u.id, u.fullName, ucm.id " +
                "FROM ScreeningExecution e " +
                "LEFT JOIN e.client c " +
                "LEFT JOIN e.ubo u " +
                "LEFT JOIN u.clientMoral ucm " +
                "WHERE (c IS NULL OR c.deleted = false) AND (ucm IS NULL OR ucm.deleted = false)",
        countQuery = "SELECT COUNT(e) FROM ScreeningExecution e " +
                     "LEFT JOIN e.client c " +
                     "LEFT JOIN e.ubo u " +
                     "LEFT JOIN u.clientMoral ucm " +
                     "WHERE (c IS NULL OR c.deleted = false) AND (ucm IS NULL OR ucm.deleted = false)"
    )
    org.springframework.data.domain.Page<Object[]> findSummaryRows(org.springframework.data.domain.Pageable pageable);
}
