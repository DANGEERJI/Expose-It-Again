package com.example.exposeit.Comment.Consumer;

import com.example.exposeit.Comment.Event.CommentEvent;
import com.example.exposeit.Comment.Event.CommentEventType;
import com.example.exposeit.Post.Repository.PostRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;

@Component
@RequiredArgsConstructor
public class CommentCountConsumer {
    private final PostRepository postRepository;
    private final StringRedisTemplate redisTemplate;

    @KafkaListener(topics = "comment-events", groupId = "comment-count-group")
    @Transactional
    public void handle(CommentEvent event) {
        String dedupeKey = "processed:comment-event:" + event.eventId();
        Boolean isNew = redisTemplate.opsForValue().setIfAbsent(dedupeKey, "1", Duration.ofHours(24));
        if (!Boolean.TRUE.equals(isNew)) {
            return;
        }
        if (event.type() == CommentEventType.CREATED) {
            postRepository.incrementCommentCount(event.postId());
        } else {
            int delta = event.delta() > 0 ? event.delta() : 1;
            postRepository.decrementCommentCountBy(event.postId(), delta);
        }
    }
}
