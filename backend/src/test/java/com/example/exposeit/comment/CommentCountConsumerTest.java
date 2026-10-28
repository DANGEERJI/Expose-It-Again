package com.example.exposeit.comment;

import com.example.exposeit.Comment.Consumer.CommentCountConsumer;
import com.example.exposeit.Comment.Event.CommentEvent;
import com.example.exposeit.Comment.Event.CommentEventType;
import com.example.exposeit.Global.Repository.ProcessedEventRepository;
import com.example.exposeit.Post.Repository.PostRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.UUID;

import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CommentCountConsumerTest {

    @Mock
    private PostRepository postRepository;

    @Mock
    private ProcessedEventRepository processedEventRepository;

    @InjectMocks
    private CommentCountConsumer consumer;

    @Test
    void handle_DuplicateEventDelivery_IncrementsExactlyOnce() {
        UUID eventId = UUID.randomUUID();
        UUID commentId = UUID.randomUUID();
        UUID postId = UUID.randomUUID();
        CommentEvent event = new CommentEvent(eventId, commentId, postId, CommentEventType.CREATED);

        // First delivery returns 1 (new), second returns 0 (duplicate)
        when(processedEventRepository.insertIfAbsent(eventId))
                .thenReturn(1)
                .thenReturn(0);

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

        when(processedEventRepository.insertIfAbsent(eventId)).thenReturn(1);

        consumer.handle(event);
        verify(postRepository, times(1)).decrementCommentCountBy(postId, 4);
    }
}

