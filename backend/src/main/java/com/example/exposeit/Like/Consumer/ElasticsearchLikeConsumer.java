package com.example.exposeit.Like.Consumer;

import com.example.exposeit.Like.Event.LikeEvent;
import com.example.exposeit.Post.Entity.Post;
import com.example.exposeit.Post.Repository.PostRepository;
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

    @KafkaListener(topics = "like-events", groupId = "el-like-consumer")
    public void handle(LikeEvent event) {
        Post post = postRepository.findById(event.postId()).orElse(null);
        if (post == null) {
            log.info("Post {} not found in Postgres, skipping ES like update", event.postId());
            return;
        }

        int likes = post.getLikes() != null ? post.getLikes() : 0;
        UpdateQuery updateQuery = UpdateQuery.builder(event.postId().toString())
                .withScript("ctx._source.likes = params.likes")
                .withParams(Map.of("likes", likes))
                .build();
        elasticsearchOperations.update(updateQuery, IndexCoordinates.of("posts"));
    }
}

