package com.example.exposeit.Like.Consumer;

import com.example.exposeit.Like.Event.LikeEvent;
import com.example.exposeit.Post.Entity.Post;
import com.example.exposeit.Post.Repository.PostRepository;
import com.example.exposeit.Post.Service.PostIndexSyncService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.elasticsearch.core.ElasticsearchOperations;
import org.springframework.data.elasticsearch.core.mapping.IndexCoordinates;
import org.springframework.data.elasticsearch.core.query.UpdateQuery;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

import java.util.Map;

@Slf4j
@Component
@RequiredArgsConstructor
public class ElasticsearchLikeConsumer {
    private final ElasticsearchOperations elasticsearchOperations;
    private final PostRepository postRepository;
    private final PostIndexSyncService postIndexSyncService;

    @KafkaListener(topics = "like-events", groupId = "el-like-consumer")
    public void handle(LikeEvent event) {
        Post post = postRepository.findById(event.postId()).orElse(null);
        if (post == null) {
            log.info("Post {} not found in Postgres, skipping ES like update", event.postId());
            return;
        }

        try {
            boolean exists = elasticsearchOperations.exists(event.postId().toString(), IndexCoordinates.of("posts"));
            if (!exists) {
                log.info("ES document for post {} is missing. Self-healing by indexing full post from Postgres", event.postId());
                postIndexSyncService.indexPost(post.getId());
                return;
            }

            int likes = post.getLikes() != null ? post.getLikes() : 0;
            UpdateQuery updateQuery = UpdateQuery.builder(event.postId().toString())
                    .withScript("ctx._source.likes = params.likes")
                    .withParams(Map.of("likes", likes))
                    .build();
            elasticsearchOperations.update(updateQuery, IndexCoordinates.of("posts"));
        } catch (Exception e) {
            log.warn("Failed to update likes in ES for post {}. Attempting self-healing full post index: {}", event.postId(), e.getMessage());
            try {
                postIndexSyncService.indexPost(post.getId());
            } catch (Exception ex) {
                log.error("Self-healing indexPost failed for post {}: {}", event.postId(), ex.getMessage());
                throw ex;
            }
        }
    }
}

