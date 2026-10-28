package com.example.exposeit.ratelimit;

import com.example.exposeit.Comment.RateLimit.CommentRateLimiter;
import com.example.exposeit.Global.RateLimit.RateLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.time.Duration;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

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
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        commentRateLimiter = new CommentRateLimiter(redisTemplate);
    }

    @Test
    void rateLimiter_FirstRequest_SetsExpiryAndAllows() {
        when(valueOperations.increment("test-key")).thenReturn(1L);
        when(redisTemplate.getExpire("test-key", TimeUnit.SECONDS)).thenReturn(60L);

        RateLimiter.RateLimitResult result = rateLimiter.checkLimit("test-key", 5, Duration.ofMinutes(1));

        assertTrue(result.allowed());
        assertEquals(0, result.retryAfterSeconds());
        verify(redisTemplate).expire("test-key", Duration.ofMinutes(1));
    }

    @Test
    void rateLimiter_ExceededLimit_BlocksAndReturnsRetryAfter() {
        when(valueOperations.increment("test-key")).thenReturn(6L);
        when(redisTemplate.getExpire("test-key", TimeUnit.SECONDS)).thenReturn(45L);

        RateLimiter.RateLimitResult result = rateLimiter.checkLimit("test-key", 5, Duration.ofMinutes(1));

        assertFalse(result.allowed());
        assertEquals(45L, result.retryAfterSeconds());
    }

    @Test
    void rateLimiter_KeyWithoutTTL_FixesTTL() {
        when(valueOperations.increment("test-key")).thenReturn(2L);
        when(redisTemplate.getExpire("test-key", TimeUnit.SECONDS)).thenReturn(-1L);

        RateLimiter.RateLimitResult result = rateLimiter.checkLimit("test-key", 5, Duration.ofMinutes(1));

        assertTrue(result.allowed());
        verify(redisTemplate).expire("test-key", Duration.ofMinutes(1));
    }

    @Test
    void commentRateLimiter_AllowsOnlyFirstCallWithinTwoSeconds() {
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
}
