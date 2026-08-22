package com.example.exposeit.Comment.DTO;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record CommentResponse(
    UUID id,
    String content,
    String authorUsername,
    UUID parentCommentId,
    int depth,
    Instant createdAt,
    List<CommentResponse> replies
) {}
