package com.example.exposeit.ratelimit;

import com.example.exposeit.Comment.RateLimit.CommentRateLimiter;
import com.example.exposeit.Global.RateLimit.RateLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.data.redis.core.script.RedisScript;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RateLimiterTest {

    @Mock
    private StringRedisTemplate redisTemplate;

    @Mock
    private ValueOperations<String, String> valueOperations;

    @InjectMocks
    private RateLimiter rateLimiter;

    private CommentRateLimiter commentRateLimiter;

    @BeforeEach
    void setUp() {
        commentRateLimiter = new CommentRateLimiter(redisTemplate);
    }

    @Test
    void rateLimiter_FirstRequest_Allows() {
        when(redisTemplate.execute(any(RedisScript.class), anyList(), anyString()))
                .thenReturn(List.of(1L, 60L));

        RateLimiter.RateLimitResult result = rateLimiter.checkLimit("test-key", 5, Duration.ofMinutes(1));

        assertTrue(result.allowed());
        assertEquals(0, result.retryAfterSeconds());
    }

    @Test
    void rateLimiter_ExceededLimit_BlocksAndReturnsRetryAfter() {
        when(redisTemplate.execute(any(RedisScript.class), anyList(), anyString()))
                .thenReturn(List.of(6L, 45L));

        RateLimiter.RateLimitResult result = rateLimiter.checkLimit("test-key", 5, Duration.ofMinutes(1));

        assertFalse(result.allowed());
        assertEquals(45L, result.retryAfterSeconds());
    }

    @Test
    void rateLimiter_RedisDown_FailsOpen() {
        when(redisTemplate.execute(any(RedisScript.class), anyList(), anyString()))
                .thenThrow(new RedisConnectionFailureException("Redis connection refused"));

        RateLimiter.RateLimitResult result = rateLimiter.checkLimit("test-key", 5, Duration.ofMinutes(1));

        // Availability over strictness: allows request when Redis is down
        assertTrue(result.allowed());
        assertEquals(0, result.retryAfterSeconds());
    }

    @Test
    void rateLimiter_ResetLimit_DeletesKey() {
        rateLimiter.resetLimit("test-key");
        verify(redisTemplate).delete("test-key");
    }

    @Test
    void commentRateLimiter_AllowsOnlyFirstCallWithinTwoSeconds() {
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        UUID userId = UUID.randomUUID();
        String expectedKey = "ratelimit:comment:" + userId;

        when(valueOperations.setIfAbsent(eq(expectedKey), eq("1"), eq(Duration.ofSeconds(2))))
                .thenReturn(true)
                .thenReturn(false);

        boolean firstCall = commentRateLimiter.allow(userId);
        boolean secondCall = commentRateLimiter.allow(userId);

        assertTrue(firstCall);
        assertFalse(secondCall);
    }

    @Test
    void commentRateLimiter_RedisDown_FailsOpen() {
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        UUID userId = UUID.randomUUID();
        String expectedKey = "ratelimit:comment:" + userId;

        when(valueOperations.setIfAbsent(eq(expectedKey), eq("1"), eq(Duration.ofSeconds(2))))
                .thenThrow(new RedisConnectionFailureException("Redis down"));

        boolean allowed = commentRateLimiter.allow(userId);
        assertTrue(allowed);
    }
}
