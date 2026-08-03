package com.example.exposeit.Like.Event.Publisher;

import com.example.exposeit.Like.Event.LikeEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class KafkaLikeEventPublisher implements LikeEventPublisher{
    private static final String TOPIC = "like-events";
    private final KafkaTemplate<String, LikeEvent> kafkaTemplate;

    @Override
    public void publish(LikeEvent event) {
        kafkaTemplate.send(TOPIC, event.postId().toString(), event)
                .whenComplete((result, ex) -> {
                    if(ex != null) {
                        log.error("Failed to publish LikeEvent{} for post {}",
                                event.eventId(), event.postId(), ex);
                    }
                });
    }
}
