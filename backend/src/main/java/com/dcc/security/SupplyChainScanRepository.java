package com.dcc.security;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface SupplyChainScanRepository extends JpaRepository<SupplyChainScan, Long> {
    List<SupplyChainScan> findTop100ByOrderByScannedAtDescIdDesc();
    Optional<SupplyChainScan> findByProjectPathAndPipelineIdAndImageDigest(
        String projectPath, Long pipelineId, String imageDigest
    );
    @EntityGraph(attributePaths = "findings")
    Optional<SupplyChainScan> findWithFindingsById(Long id);
    long countByScanStatus(String scanStatus);
    long countBySignatureVerifiedFalse();
    @Query("select coalesce(sum(s.criticalCount), 0) from SupplyChainScan s")
    Long sumCriticalFindings();
    Optional<SupplyChainScan> findTopByOrderByScannedAtDesc();
}
