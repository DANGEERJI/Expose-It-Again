package com.example.exposeit.integration;

import com.example.exposeit.Authentication.DTO.MessageResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
public class TestAdminController {

    @GetMapping("/test")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<MessageResponse> testAdmin() {
        return ResponseEntity.ok(new MessageResponse("Admin access granted"));
    }
}

