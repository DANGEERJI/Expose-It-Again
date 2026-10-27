package com.example.exposeit.Comment.Event;

import com.example.exposeit.Comment.Event.Publisher.KafkaCommentEventPublisher;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
@RequiredArgsConstructor
public class CommentEventListener {
    private final KafkaCommentEventPublisher publisher;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onCommentEvent(CommentDomainEvent event) {
        publisher.publish(new CommentEvent(event.eventId(), event.commentId(), event.postId(), event.type(), event.delta()));
    }
}
