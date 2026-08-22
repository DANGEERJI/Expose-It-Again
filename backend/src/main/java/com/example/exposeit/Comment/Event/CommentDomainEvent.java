package com.example.exposeit.Comment.Event;
import java.util.UUID;
public record CommentDomainEvent(
    UUID eventId,
    UUID commentId,
    UUID postId,
    CommentEventType type
) {}
