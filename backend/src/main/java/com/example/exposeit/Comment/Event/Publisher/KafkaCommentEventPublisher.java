package com.example.exposeit.Comment.Event.Publisher;

import com.example.exposeit.Comment.Event.CommentEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class KafkaCommentEventPublisher {
    private static final String TOPIC = "comment-events";
    private final KafkaTemplate<String, CommentEvent> commentKafkaTemplate;

    public void publish(CommentEvent event) {
        commentKafkaTemplate.send(TOPIC, event.postId().toString(), event)
                .whenComplete((result, ex) -> {
                    if (ex != null) {
                        log.error("Failed to publish CommentEvent {} for post {}",
                                event.eventId(), event.postId(), ex);
                    }
                });
    }
}
