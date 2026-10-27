package com.example.exposeit.Comment.Event;

import java.util.UUID;

public record CommentEvent(
    UUID eventId,
    UUID commentId,
    UUID postId,
    CommentEventType type,
    int delta
) {
    public CommentEvent(UUID eventId, UUID commentId, UUID postId, CommentEventType type) {
        this(eventId, commentId, postId, type, 1);
    }
}
