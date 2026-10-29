package com.example.exposeit.Like.Controller;

import com.example.exposeit.Comment.Exception.RateLimitExceededException;
import com.example.exposeit.Global.RateLimit.RateLimiter;
import com.example.exposeit.Like.DTO.LikeResponse;
import com.example.exposeit.Like.DTO.LikeStatusResponse;
import com.example.exposeit.Like.Servicde.LIkeService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/posts/{postId}/likes")
public class LIkeController {
    private final LIkeService lIkeService;
    private final RateLimiter rateLimiter;

    @PostMapping
    public ResponseEntity<LikeResponse> like(@PathVariable UUID postId, @AuthenticationPrincipal UserDetails principal) {
        RateLimiter.RateLimitResult limit = rateLimiter.checkLimit("ratelimit:like:" + principal.getUsername(), 60, Duration.ofMinutes(1));
        if (!limit.allowed()) {
            throw new RateLimitExceededException("Too many like actions. Please slow down.", limit.retryAfterSeconds());
        }

        LikeResponse response = lIkeService.likePost(postId, principal.getUsername());
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @DeleteMapping
    public ResponseEntity<Void> unLike(@PathVariable UUID postId, @AuthenticationPrincipal UserDetails principal) {
        RateLimiter.RateLimitResult limit = rateLimiter.checkLimit("ratelimit:like:" + principal.getUsername(), 60, Duration.ofMinutes(1));
        if (!limit.allowed()) {
            throw new RateLimitExceededException("Too many like actions. Please slow down.", limit.retryAfterSeconds());
        }

        lIkeService.unlikePost(postId, principal.getUsername());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/status")
    public ResponseEntity<LikeStatusResponse> status(@PathVariable UUID postId, @AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.ok(lIkeService.getStatus(postId, principal.getUsername()));
    }
}
