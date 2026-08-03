package com.example.exposeit.Like.Event;

import java.time.Instant;
import java.util.UUID;

public record LikeEvent(
        UUID eventId,
        UUID postId,
        UUID userId,
        LikeEventType type,
        Instant occurredAt
) {}
