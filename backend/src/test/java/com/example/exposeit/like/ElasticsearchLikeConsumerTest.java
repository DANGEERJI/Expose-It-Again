package com.example.exposeit.like;

import com.example.exposeit.Like.Consumer.ElasticsearchLikeConsumer;
import com.example.exposeit.Like.Event.LikeEvent;
import com.example.exposeit.Like.Event.LikeEventType;
import com.example.exposeit.Post.Entity.Post;
import com.example.exposeit.Post.Repository.PostRepository;
import com.example.exposeit.Post.Service.PostIndexSyncService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.elasticsearch.core.ElasticsearchOperations;
import org.springframework.data.elasticsearch.core.mapping.IndexCoordinates;
import org.springframework.data.elasticsearch.core.query.UpdateQuery;

import java.util.Optional;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ElasticsearchLikeConsumerTest {

    @Mock
    private ElasticsearchOperations elasticsearchOperations;

    @Mock
    private PostRepository postRepository;

    @Mock
    private PostIndexSyncService postIndexSyncService;

    @InjectMocks
    private ElasticsearchLikeConsumer consumer;

    private UUID postId;
    private LikeEvent likeEvent;
    private Post post;

    @BeforeEach
    void setUp() {
        postId = UUID.randomUUID();
        likeEvent = new LikeEvent(UUID.randomUUID(), postId, UUID.randomUUID(), LikeEventType.LIKED, java.time.Instant.now());
        post = Post.builder().id(postId).likes(42).build();
    }

    @Test
    void handle_MissingPostInPostgres_SkipsCleanly() {
        when(postRepository.findById(postId)).thenReturn(Optional.empty());

        consumer.handle(likeEvent);

        verifyNoInteractions(elasticsearchOperations);
        verifyNoInteractions(postIndexSyncService);
    }

    @Test
    void handle_MissingDocInES_SelfHealsViaPostIndexSyncService() {
        when(postRepository.findById(postId)).thenReturn(Optional.of(post));
        when(elasticsearchOperations.exists(eq(postId.toString()), any(IndexCoordinates.class))).thenReturn(false);

        consumer.handle(likeEvent);

        verify(postIndexSyncService, times(1)).indexPost(postId);
        verify(elasticsearchOperations, never()).update(any(UpdateQuery.class), any(IndexCoordinates.class));
    }

    @Test
    void handle_DocExistsInES_UpdatesLikes() {
        when(postRepository.findById(postId)).thenReturn(Optional.of(post));
        when(elasticsearchOperations.exists(eq(postId.toString()), any(IndexCoordinates.class))).thenReturn(true);

        consumer.handle(likeEvent);

        verify(elasticsearchOperations, times(1)).update(any(UpdateQuery.class), eq(IndexCoordinates.of("posts")));
        verifyNoInteractions(postIndexSyncService);
    }

    @Test
    void handle_UpdateFails_SelfHealsViaPostIndexSyncService() {
        when(postRepository.findById(postId)).thenReturn(Optional.of(post));
        when(elasticsearchOperations.exists(eq(postId.toString()), any(IndexCoordinates.class))).thenReturn(true);
        doThrow(new RuntimeException("ES cluster unavailable"))
                .when(elasticsearchOperations).update(any(UpdateQuery.class), any(IndexCoordinates.class));

        consumer.handle(likeEvent);

        verify(postIndexSyncService, times(1)).indexPost(postId);
    }
}
