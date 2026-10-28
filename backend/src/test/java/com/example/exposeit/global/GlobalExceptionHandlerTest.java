package com.example.exposeit.global;

import com.example.exposeit.Comment.Exception.RateLimitExceededException;
import com.example.exposeit.Global.Advice.GlobalExceptionHandler;
import com.example.exposeit.Global.DTO.ErrorResponse;
import com.example.exposeit.Global.Exception.BadRequestException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import static org.junit.jupiter.api.Assertions.*;

class GlobalExceptionHandlerTest {

    private GlobalExceptionHandler handler;

    @BeforeEach
    void setUp() {
        handler = new GlobalExceptionHandler();
    }

    @Test
    void handleBadRequest_Returns400WithSpecificMessage() {
        BadRequestException ex = new BadRequestException("Invalid page size: must be positive");
        ResponseEntity<ErrorResponse> response = handler.handleBadRequest(ex);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(400, response.getBody().status());
        assertEquals("Invalid page size: must be positive", response.getBody().message());
    }

    @Test
    void handleIllegalArgument_Returns500WithGenericMessageAndNoLeak() {
        IllegalArgumentException ex = new IllegalArgumentException("Internal sensitive secret DB error");
        ResponseEntity<ErrorResponse> response = handler.handleIllegalArgument(ex);

        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(500, response.getBody().status());
        assertEquals("An unexpected error occurred", response.getBody().message());
        assertFalse(response.getBody().message().contains("sensitive"));
    }

    @Test
    void handleRateLimitExceeded_SetsRetryAfterHeader() {
        RateLimitExceededException ex = new RateLimitExceededException("Too many comments", 5);
        ResponseEntity<ErrorResponse> response = handler.handleRateLimitExceeded(ex);

        assertEquals(HttpStatus.TOO_MANY_REQUESTS, response.getStatusCode());
        assertEquals("5", response.getHeaders().getFirst("Retry-After"));
        assertNotNull(response.getBody());
        assertEquals(429, response.getBody().status());
    }
}
