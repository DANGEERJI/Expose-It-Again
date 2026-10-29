package com.example.exposeit.Global.DTO;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.Map;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ErrorResponse(
        int status,
        String error,
        String message,
        String timeStamp,
        Map<String, String> errors
) {
    public ErrorResponse(int status, String error, String message, String timeStamp) {
        this(status, error, message, timeStamp, null);
    }

    public ErrorResponse(int status, String error, String message) {
        this(status, error, message, Instant.now().toString(), null);
    }

    public ErrorResponse(int status, String error, String message, LocalDateTime timeStamp) {
        this(status, error, message, Instant.now().toString(), null);
    }

    public ErrorResponse(int status, String error, String message, LocalDateTime timeStamp, Map<String, String> errors) {
        this(status, error, message, Instant.now().toString(), errors);
    }
}
