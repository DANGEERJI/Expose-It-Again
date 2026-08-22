package com.example.exposeit.Comment.Event;
import java.util.UUID;
public record CommentEvent(
    UUID eventId,
    UUID commentId,
    UUID postId,
    CommentEventType type
) {}
