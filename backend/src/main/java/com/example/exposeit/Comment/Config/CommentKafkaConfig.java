package com.example.exposeit.Comment.Config;

import com.example.exposeit.Comment.Event.CommentEvent;
import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.boot.kafka.autoconfigure.KafkaProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;
import org.springframework.kafka.core.DefaultKafkaProducerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.core.ProducerFactory;

@Configuration
public class CommentKafkaConfig {

    @Bean
    public NewTopic commentEventsTopic() {
        return TopicBuilder.name("comment-events")
                .partitions(6)
                .replicas(1)
                .build();
    }

    @Bean
    public NewTopic commentEventsDltTopic() {
        return TopicBuilder.name("comment-events.DLT")
                .partitions(6)
                .replicas(1)
                .build();
    }

    @Bean
    public ProducerFactory<String, CommentEvent> commentProducerFactory(KafkaProperties kafkaProperties) {
        return new DefaultKafkaProducerFactory<>(kafkaProperties.buildProducerProperties());
    }

    @Bean
    public KafkaTemplate<String, CommentEvent> commentKafkaTemplate(ProducerFactory<String, CommentEvent> commentProducerFactory) {
        return new KafkaTemplate<>(commentProducerFactory);
    }
}
