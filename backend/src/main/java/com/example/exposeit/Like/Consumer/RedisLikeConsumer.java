package com.example.exposeit.Like.Consumer;

import com.example.exposeit.Like.Event.LikeEvent;
import com.example.exposeit.Post.Entity.Post;
import com.example.exposeit.Post.Repository.PostRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class RedisLikeConsumer {
    private final StringRedisTemplate redisTemplate;
    private final PostRepository postRepository;

    @KafkaListener(topics = "like-events", groupId = "redis-like-consumer")
    public void handle(LikeEvent event) {
        Post post = postRepository.findById(event.postId()).orElse(null);
        if (post == null) {
            log.info("Post {} not found in Postgres, skipping Redis like update", event.postId());
            return;
        }

        int likes = post.getLikes() != null ? post.getLikes() : 0;
        String countKey = "post:" + event.postId() + ":likeCount";
        redisTemplate.opsForValue().set(countKey, String.valueOf(likes));
    }
}

