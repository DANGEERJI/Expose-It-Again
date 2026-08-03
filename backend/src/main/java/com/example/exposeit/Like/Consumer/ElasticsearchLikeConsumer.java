package com.example.exposeit.Like.Consumer;

import com.example.exposeit.Like.Event.LikeEvent;
import com.example.exposeit.Like.Event.LikeEventType;
import lombok.RequiredArgsConstructor;
import org.springframework.data.elasticsearch.core.ElasticsearchOperations;
import org.springframework.data.elasticsearch.core.mapping.IndexCoordinates;
import org.springframework.data.elasticsearch.core.query.UpdateQuery;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

import java.util.Map;

@Component
@RequiredArgsConstructor
public class ElasticsearchLikeConsumer {
    private final ElasticsearchOperations elasticsearchOperations;

    @KafkaListener(topics = "like-events", groupId = "el-like-consumer")
    public void handle(LikeEvent event) {
        int delta = event.type() == LikeEventType.LIKED? 1 : -1;
        UpdateQuery updateQuery = UpdateQuery.builder(event.postId().toString())
                .withScript("ctx._source.likes = Math.max(0, ctx._source.likes + params.delta)")
                .withParams(Map.of("delta", delta))
                .build();
        elasticsearchOperations.update(updateQuery, IndexCoordinates.of("posts"));
    }
}
