package com.example.exposeit.Like.Event.Publisher;

import com.example.exposeit.Like.Event.LikeEvent;
import org.springframework.stereotype.Component;

@Component
public interface LikeEventPublisher {
    void publish(LikeEvent event);
}
