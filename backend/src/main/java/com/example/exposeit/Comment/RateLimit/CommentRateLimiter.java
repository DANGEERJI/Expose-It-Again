package com.example.exposeit.Comment.RateLimit;

import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class CommentRateLimiter {
    private final StringRedisTemplate redisTemplate;

    public boolean allow(UUID userId) {
        String key = "ratelimit:comment:" + userId;
        Long count = redisTemplate.opsForValue().increment(key);
        if (count != null && count == 1) {
            redisTemplate.expire(key, Duration.ofSeconds(2));
        }
        return count != null && count <= 1;
    }
}
