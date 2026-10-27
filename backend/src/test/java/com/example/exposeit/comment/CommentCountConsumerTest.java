package com.example.exposeit.comment;

import com.example.exposeit.Comment.Consumer.CommentCountConsumer;
import com.example.exposeit.Comment.Event.CommentEvent;
import com.example.exposeit.Comment.Event.CommentEventType;
import com.example.exposeit.Post.Repository.PostRepository;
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

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CommentCountConsumerTest {

    @Mock
    private PostRepository postRepository;

    @Mock
    private StringRedisTemplate redisTemplate;

    @Mock
    private ValueOperations<String, String> valueOperations;

    @InjectMocks
    private CommentCountConsumer consumer;

    @BeforeEach
    void setUp() {
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
    }

    @Test
    void handle_DuplicateEventDelivery_IncrementsExactlyOnce() {
        UUID eventId = UUID.randomUUID();
        UUID commentId = UUID.randomUUID();
        UUID postId = UUID.randomUUID();
        CommentEvent event = new CommentEvent(eventId, commentId, postId, CommentEventType.CREATED);

        String dedupeKey = "processed:comment-event:" + eventId;

        // First delivery: key is absent, setIfAbsent returns true
        when(valueOperations.setIfAbsent(eq(dedupeKey), eq("1"), any(Duration.class)))
                .thenReturn(Boolean.TRUE)
                .thenReturn(Boolean.FALSE); // Second delivery: key already exists, returns false

        // Delivery 1
        consumer.handle(event);
        verify(postRepository, times(1)).incrementCommentCount(postId);

        // Delivery 2 (Duplicate)
        consumer.handle(event);
        // Should STILL be called only once
        verify(postRepository, times(1)).incrementCommentCount(postId);
    }

    @Test
    void handle_DeleteEvent_DecrementsCount() {
        UUID eventId = UUID.randomUUID();
        UUID commentId = UUID.randomUUID();
        UUID postId = UUID.randomUUID();
        CommentEvent event = new CommentEvent(eventId, commentId, postId, CommentEventType.DELETED, 4);

        String dedupeKey = "processed:comment-event:" + eventId;
        when(valueOperations.setIfAbsent(eq(dedupeKey), eq("1"), any(Duration.class)))
                .thenReturn(Boolean.TRUE);

        consumer.handle(event);
        verify(postRepository, times(1)).decrementCommentCountBy(postId, 4);
    }
}
