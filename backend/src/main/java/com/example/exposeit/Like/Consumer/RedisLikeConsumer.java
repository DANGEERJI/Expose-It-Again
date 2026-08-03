package com.example.exposeit.Like.Consumer;

import com.example.exposeit.Like.Event.LikeEvent;
import com.example.exposeit.Like.Event.LikeEventType;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class RedisLikeConsumer {
    private final StringRedisTemplate redisTemplate;

    @KafkaListener(topics = "like-events", groupId = "redis-like-consumer")
    public void handle(LikeEvent event) {
        String countKey = "post:" + event.postId() + ":likeCount";
        if(event.type() == LikeEventType.LIKED) {
            redisTemplate.opsForValue().increment(countKey);
        } else {
            Long newVal = redisTemplate.opsForValue().decrement(countKey);
            if(newVal != null && newVal < 0)
                redisTemplate.opsForValue().set(countKey, "0");
        }
    }
}
