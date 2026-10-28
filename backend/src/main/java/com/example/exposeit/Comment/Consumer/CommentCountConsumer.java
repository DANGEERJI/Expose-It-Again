package com.example.exposeit.Comment.Consumer;

import com.example.exposeit.Comment.Event.CommentEvent;
import com.example.exposeit.Comment.Event.CommentEventType;
import com.example.exposeit.Global.Repository.ProcessedEventRepository;
import com.example.exposeit.Post.Repository.PostRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;

@Slf4j
@Component
@RequiredArgsConstructor
public class CommentCountConsumer {
    private final PostRepository postRepository;
    private final ProcessedEventRepository processedEventRepository;

    @KafkaListener(topics = "comment-events", groupId = "comment-count-group")
    @Transactional
    public void handle(CommentEvent event) {
        if (event.eventId() != null) {
            int inserted = processedEventRepository.insertIfAbsent(event.eventId());
            if (inserted == 0) {
                log.info("Duplicate comment event {} ignored", event.eventId());
                return;
            }
        }

        if (event.type() == CommentEventType.CREATED) {
            postRepository.incrementCommentCount(event.postId());
        } else {
            int delta = event.delta() > 0 ? event.delta() : 1;
            postRepository.decrementCommentCountBy(event.postId(), delta);
        }
    }

    @Scheduled(cron = "0 0 2 * * *") // Daily at 2 AM
    @Transactional
    public void cleanupOldProcessedEvents() {
        int deleted = processedEventRepository.deleteOlderThan(Instant.now().minus(Duration.ofDays(7)));
        if (deleted > 0) {
            log.info("Cleaned up {} old processed events", deleted);
        }
    }
}

