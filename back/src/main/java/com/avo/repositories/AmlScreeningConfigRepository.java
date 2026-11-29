package com.avo.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.avo.entities.AmlScreeningConfig;

@Repository
public interface AmlScreeningConfigRepository extends JpaRepository<AmlScreeningConfig, Long> {
}
