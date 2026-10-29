package com.example.exposeit.Comment.RateLimit;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class CommentRateLimiter {
    private final StringRedisTemplate redisTemplate;

    public boolean allow(UUID userId) {
        try {
            String key = "ratelimit:comment:" + userId;
            Boolean set = redisTemplate.opsForValue().setIfAbsent(key, "1", Duration.ofSeconds(2));
            return Boolean.TRUE.equals(set);
        } catch (Exception ex) {
            log.error("Redis rate limiter error in CommentRateLimiter for user: {}. Failing open.", userId, ex);
            return true;
        }
    }
}
