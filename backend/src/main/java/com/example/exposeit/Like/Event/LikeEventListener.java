package com.example.exposeit.Like.Event;

import com.example.exposeit.Like.Event.Publisher.LikeEventPublisher;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
@RequiredArgsConstructor
public class LikeEventListener {
    private final LikeEventPublisher likeEventPublisher;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onLikeEvent(LikeEvent event){
        likeEventPublisher.publish(event);
    }
}
