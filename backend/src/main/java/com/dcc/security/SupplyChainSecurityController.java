package com.dcc.security;

import com.dcc.security.dto.SupplyChainDtos.*;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/supply-chain")
public class SupplyChainSecurityController {
    private final SupplyChainSecurityService service;

    public SupplyChainSecurityController(SupplyChainSecurityService service) {
        this.service = service;
    }

    @GetMapping("/overview")
    public SupplyChainOverviewResponse overview() { return service.overview(); }

    @GetMapping("/reports")
    public List<SupplyChainReportSummaryResponse> reports(@RequestParam(defaultValue = "50") int limit) {
        return service.reports(limit);
    }

    @GetMapping("/reports/{id}")
    public SupplyChainReportDetailResponse report(@PathVariable long id) { return service.report(id); }

    @PostMapping("/reports")
    public SupplyChainReportSummaryResponse ingest(
        @RequestHeader(value = "X-DCC-Ingest-Token", required = false) String token,
        @RequestBody SupplyChainReportRequest request
    ) {
        return service.ingest(token, request);
    }
}
