package com.example.exposeit.User.DTO;

import java.time.Instant;

public record UserProfileResponse(
        String userName,
        Instant createdAt,
        long postCount
) {}

