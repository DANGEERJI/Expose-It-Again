package com.example.exposeit.Like.Config;

import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;

@Configuration
public class LikeKafkaConfig {
    @Bean
    public NewTopic likeEventsTopic() {
        return TopicBuilder.name("like-events")
                .partitions(6)
                .replicas(1)
                .build();
    }

    @Bean
    public NewTopic likeEventsDltTopic() {
        return TopicBuilder.name("like-events.DLT")
                .partitions(6)
                .replicas(1)
                .build();
    }
}
