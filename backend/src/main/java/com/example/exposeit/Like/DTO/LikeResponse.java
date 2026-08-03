package com.example.exposeit.Like.DTO;

import lombok.Builder;
import lombok.Data;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
public class LikeResponse {
    UUID id;
    UUID postId;
    UUID userId;
    Instant createdAt;
}
