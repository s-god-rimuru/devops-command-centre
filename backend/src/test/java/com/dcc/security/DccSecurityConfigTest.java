package com.dcc.security;

import com.dcc.system.HealthController;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(HealthController.class)
@Import(DccSecurityConfig.class)
class DccSecurityConfigTest {
    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private JwtDecoder jwtDecoder;

    @Test
    void healthEndpointIsPublic() throws Exception {
        mockMvc.perform(get("/api/v1/system/health"))
            .andExpect(status().isOk());
    }

    @Test
    void dashboardReadEndpointsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/v1/agents"))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void dashboardMutationsRequireAdministratorRole() throws Exception {
        mockMvc.perform(post("/api/v1/alerts/1/acknowledge").with(jwt()))
            .andExpect(status().isForbidden());
    }

    @Test
    void ingestionEndpointsKeepTheirServiceCredentialFlow() throws Exception {
        mockMvc.perform(post("/api/v1/supply-chain/reports"))
            .andExpect(status().isNotFound());
    }

    @Test
    void administratorsMayUseDashboardMutations() throws Exception {
        mockMvc.perform(post("/api/v1/alerts/1/acknowledge")
                .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_DCC_ADMIN"))))
            .andExpect(status().isNotFound());
    }
}
