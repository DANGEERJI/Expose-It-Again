package com.example.exposeit.Global.RateLimit;

import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.concurrent.TimeUnit;

@Component
@RequiredArgsConstructor
public class RateLimiter {
    private final StringRedisTemplate redisTemplate;

    public record RateLimitResult(boolean allowed, long retryAfterSeconds) {}

    public RateLimitResult checkLimit(String key, int maxRequests, Duration window) {
        Long count = redisTemplate.opsForValue().increment(key);
        if (count != null && count == 1) {
            redisTemplate.expire(key, window);
        }

        Long ttl = redisTemplate.getExpire(key, TimeUnit.SECONDS);
        if (ttl != null && ttl < 0) {
            redisTemplate.expire(key, window);
            ttl = window.toSeconds();
        }

        if (count != null && count > maxRequests) {
            long retryAfter = (ttl != null && ttl > 0) ? ttl : window.toSeconds();
            return new RateLimitResult(false, retryAfter);
        }

        return new RateLimitResult(true, 0);
    }
}
