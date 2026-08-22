package com.example.exposeit.Comment.Consumer;

import com.example.exposeit.Comment.Event.CommentEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class CommentCacheInvalidationConsumer {
    private final StringRedisTemplate redisTemplate;

    @KafkaListener(topics = "comment-events", groupId = "comment-cache-group")
    public void handle(CommentEvent event) {
        // Invalidate cached root-comment pages
        redisTemplate.delete("post:" + event.postId() + ":comments:page0");
    }
}
