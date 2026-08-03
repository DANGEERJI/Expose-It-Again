package com.example.exposeit.Like.Exception;

import java.util.UUID;

public class LikeAlreadyExistsException extends RuntimeException{
    public LikeAlreadyExistsException(UUID postId, UUID userId) {
        super("User " + userId + " already liked post " + postId);
    }
}
