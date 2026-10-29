package com.example.exposeit.integration;

import com.example.exposeit.Authentication.DTO.AuthRequest;
import com.example.exposeit.Authentication.DTO.AuthRegister;
import com.example.exposeit.User.Entity.Role;
import com.example.exposeit.User.Entity.User;
import com.example.exposeit.User.Repository.UserRepository;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MvcResult;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

public class AuthIntegrationTest extends IntegrationTestBase {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    void scenario1_WrongPassword_Returns401JsonInvalidCredentials() throws Exception {
        AuthRequest req = new AuthRequest("nobody_" + UUID.randomUUID(), "wrongpassword");

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.message").value("Invalid Credentials!"));
    }

    @Test
    void scenario2_RegisterValidationAndCaseInsensitiveDuplicate() throws Exception {
        // Validation error
        AuthRegister badReq = new AuthRegister("", "bad-email", "");
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(badReq)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.errors").isMap());

        // Case-insensitive duplicate check
        String uname = "CaseUser_" + UUID.randomUUID().toString().substring(0, 8);
        AuthRegister reg1 = new AuthRegister(uname, uname + "@test.com", "Password123!");
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reg1)))
                .andExpect(status().isCreated());

        // Same username in lower case
        AuthRegister reg2 = new AuthRegister(uname.toLowerCase(), uname + "2@test.com", "Password123!");
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reg2)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));
    }

    @Test
    void scenario5_ExpiredOrInvalidAccessTokenWithValidRefreshToken_RefreshesSuccessfully() throws Exception {
        String uname = "refreshuser_" + UUID.randomUUID().toString().substring(0, 8);
        AuthRegister reg = new AuthRegister(uname, uname + "@test.com", "Password123!");
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reg)))
                .andExpect(status().isCreated());

        AuthRequest loginReq = new AuthRequest(uname, "Password123!");
        MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(loginReq)))
                .andExpect(status().isOk())
                .andReturn();

        Cookie refreshCookie = loginResult.getResponse().getCookie("refresh_token");
        assertNotNull(refreshCookie);

        // Send invalid access token with valid refresh token
        Cookie badAccessCookie = new Cookie("access_token", "invalid.garbage.jwt");

        mockMvc.perform(post("/api/auth/refresh")
                        .cookie(badAccessCookie, refreshCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Refreshed"));
    }

    @Test
    void scenario6_MultiDeviceLogin_BothRefreshTokensRemainValid() throws Exception {
        String uname = "multidev_" + UUID.randomUUID().toString().substring(0, 8);
        AuthRegister reg = new AuthRegister(uname, uname + "@test.com", "Password123!");
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reg)))
                .andExpect(status().isCreated());

        AuthRequest loginReq = new AuthRequest(uname, "Password123!");

        // Device 1 login
        MvcResult res1 = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(loginReq)))
                .andExpect(status().isOk())
                .andReturn();
        Cookie refreshCookie1 = res1.getResponse().getCookie("refresh_token");
        assertNotNull(refreshCookie1);

        // Device 2 login
        MvcResult res2 = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(loginReq)))
                .andExpect(status().isOk())
                .andReturn();
        Cookie refreshCookie2 = res2.getResponse().getCookie("refresh_token");
        assertNotNull(refreshCookie2);

        // Both refresh tokens succeed
        mockMvc.perform(post("/api/auth/refresh").cookie(refreshCookie1))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/auth/refresh").cookie(refreshCookie2))
                .andExpect(status().isOk());
    }

    @Test
    @WithMockUser(username = "adminuser", roles = {"ADMIN"})
    void scenarioAdmin_AdminRoleAccessAllowed() throws Exception {
        mockMvc.perform(get("/api/admin/test"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Admin access granted"));
    }

    @Test
    @WithMockUser(username = "regularuser", roles = {"USER"})
    void scenarioAdmin_UserRoleAccessDenied() throws Exception {
        mockMvc.perform(get("/api/admin/test"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));
    }

    @Test
    void scenario_RateLimitExceeded_ExposesRetryAfterHeaderUnderCors() throws Exception {
        String testUser = "rl_cors_" + UUID.randomUUID();
        AuthRequest req = new AuthRequest(testUser, "wrongpass");

        // Attempt 10 failed logins from same IP + user to exceed threshold
        for (int i = 0; i < 10; i++) {
            mockMvc.perform(post("/api/auth/login")
                            .header("Origin", "http://localhost:3000")
                            .with(request -> { request.setRemoteAddr("198.51.100.1"); return request; })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(req)))
                    .andExpect(status().isUnauthorized());
        }

        // 11th attempt triggers 429 and returns exposed Retry-After header
        mockMvc.perform(post("/api/auth/login")
                        .header("Origin", "http://localhost:3000")
                        .with(request -> { request.setRemoteAddr("198.51.100.1"); return request; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(header().string("Access-Control-Expose-Headers", org.hamcrest.Matchers.containsString("Retry-After")));
    }
}
