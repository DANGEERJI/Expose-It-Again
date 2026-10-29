package com.example.exposeit.Global.RateLimit;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Collections;
import java.util.List;

/**
 * Shared rate limiter implementing atomic increment + TTL assignment via Lua script.
 * Fails open (allows request) if Redis is unavailable, logging an ERROR.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class RateLimiter {
    private final StringRedisTemplate redisTemplate;

    private static final RedisScript<List> RATE_LIMIT_SCRIPT = new DefaultRedisScript<>(
            "local current = redis.call('INCR', KEYS[1])\n" +
            "if current == 1 then\n" +
            "    redis.call('EXPIRE', KEYS[1], ARGV[1])\n" +
            "else\n" +
            "    local ttl = redis.call('TTL', KEYS[1])\n" +
            "    if ttl == -1 then\n" +
            "        redis.call('EXPIRE', KEYS[1], ARGV[1])\n" +
            "    end\n" +
            "end\n" +
            "local ttl = redis.call('TTL', KEYS[1])\n" +
            "return {current, ttl}",
            List.class
    );

    public record RateLimitResult(boolean allowed, long retryAfterSeconds) {}

    public RateLimitResult checkLimit(String key, int maxRequests, Duration window) {
        String safeKey = capKey(key);
        try {
            long windowSeconds = Math.max(1, window.toSeconds());
            List<?> result = redisTemplate.execute(
                    RATE_LIMIT_SCRIPT,
                    Collections.singletonList(safeKey),
                    String.valueOf(windowSeconds)
            );

            if (result != null && result.size() >= 2) {
                long count = ((Number) result.get(0)).longValue();
                long ttl = ((Number) result.get(1)).longValue();
                if (count > maxRequests) {
                    long retryAfter = ttl > 0 ? ttl : windowSeconds;
                    return new RateLimitResult(false, retryAfter);
                }
            }
            return new RateLimitResult(true, 0);
        } catch (Exception ex) {
            log.error("Redis rate limiter error for key: {}. Failing open (availability over strictness).", safeKey, ex);
            return new RateLimitResult(true, 0);
        }
    }

    public void resetLimit(String key) {
        String safeKey = capKey(key);
        try {
            redisTemplate.delete(safeKey);
        } catch (Exception ex) {
            log.error("Redis rate limiter reset error for key: {}. Continuing.", safeKey, ex);
        }
    }

    private String capKey(String key) {
        if (key == null) return "ratelimit:unknown";
        return key.length() > 200 ? key.substring(0, 200) : key;
    }
}
