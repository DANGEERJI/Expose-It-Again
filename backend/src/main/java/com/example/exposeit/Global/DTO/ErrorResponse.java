package com.example.exposeit.Global.DTO;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.LocalDateTime;
import java.util.Map;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ErrorResponse(
        int status,
        String error,
        String message,
        LocalDateTime timeStamp,
        Map<String, String> errors
) {
    public ErrorResponse(int status, String error, String message, LocalDateTime timeStamp) {
        this(status, error, message, timeStamp, null);
    }
}
