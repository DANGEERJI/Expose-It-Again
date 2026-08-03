package com.example.exposeit.Config;

import com.example.exposeit.Like.Event.LikeEvent;
import org.springframework.boot.kafka.autoconfigure.KafkaProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.core.DefaultKafkaProducerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.core.ProducerFactory;

@Configuration
public class KafkaProducerConfig{
    @Bean
    public ProducerFactory<String, LikeEvent> likeProducerFactory(KafkaProperties kafkaProperties) {
        return new DefaultKafkaProducerFactory<>(kafkaProperties.buildProducerProperties());
    }

    @Bean
    public KafkaTemplate<String, LikeEvent> likeKafkaTemplate(ProducerFactory<String, LikeEvent> likeProducerFactory) {
        return new KafkaTemplate<>(likeProducerFactory);
    }
}
