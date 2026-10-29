package com.example.exposeit.auth;

import com.example.exposeit.Authentication.Service.JWTService;
import io.jsonwebtoken.Jwts;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Base64;

import static org.junit.jupiter.api.Assertions.*;

class JWTServiceTest {

    @Test
    void validateSecretKey_Valid256BitBase64Key_Succeeds() {
        JWTService jwtService = new JWTService();
        // Generate random 256-bit key at runtime
        String validKey = Base64.getEncoder().encodeToString(Jwts.SIG.HS256.key().build().getEncoded());
        ReflectionTestUtils.setField(jwtService, "SECRET_KEY", validKey);
        ReflectionTestUtils.setField(jwtService, "JwtExpiration", 900000L);

        assertDoesNotThrow(jwtService::validateSecretKey);
    }

    @Test
    void validateSecretKey_ShortKey_ThrowsIllegalStateException() {
        JWTService jwtService = new JWTService();
        // 8-byte Base64 key (64 bits, < 256 bits)
        String shortKey = "c2hvcnRrZXk=";
        ReflectionTestUtils.setField(jwtService, "SECRET_KEY", shortKey);

        IllegalStateException ex = assertThrows(IllegalStateException.class, jwtService::validateSecretKey);
        assertTrue(ex.getMessage().contains("at least 256 bits"));
    }

    @Test
    void validateSecretKey_BlankKey_ThrowsIllegalStateException() {
        JWTService jwtService = new JWTService();
        ReflectionTestUtils.setField(jwtService, "SECRET_KEY", "   ");

        assertThrows(IllegalStateException.class, jwtService::validateSecretKey);
    }
}
