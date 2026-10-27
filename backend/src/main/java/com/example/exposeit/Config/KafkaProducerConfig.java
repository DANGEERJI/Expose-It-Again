package com.example.exposeit.Config;

import com.example.exposeit.Like.Event.LikeEvent;
import org.apache.kafka.common.serialization.ByteArraySerializer;
import org.apache.kafka.common.serialization.Serializer;
import org.springframework.boot.kafka.autoconfigure.KafkaProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.core.DefaultKafkaProducerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.core.ProducerFactory;
import org.springframework.kafka.support.serializer.DelegatingByTypeSerializer;
import org.springframework.kafka.support.serializer.JsonSerializer;

import java.util.HashMap;
import java.util.Map;

@Configuration
public class KafkaProducerConfig {
    @Bean
    public ProducerFactory<String, LikeEvent> likeProducerFactory(KafkaProperties kafkaProperties) {
        return new DefaultKafkaProducerFactory<>(kafkaProperties.buildProducerProperties());
    }

    @Bean
    public KafkaTemplate<String, LikeEvent> likeKafkaTemplate(ProducerFactory<String, LikeEvent> likeProducerFactory) {
        return new KafkaTemplate<>(likeProducerFactory);
    }

    @Bean
    public ProducerFactory<Object, Object> genericProducerFactory(KafkaProperties kafkaProperties) {
        Map<String, Object> props = kafkaProperties.buildProducerProperties();
        DefaultKafkaProducerFactory<Object, Object> factory = new DefaultKafkaProducerFactory<>(props);
        Map<Class<?>, Serializer<?>> delegates = new HashMap<>();
        delegates.put(byte[].class, new ByteArraySerializer());
        delegates.put(Object.class, new JsonSerializer<Object>());
        factory.setValueSerializer(new DelegatingByTypeSerializer(delegates));
        return factory;
    }

    @Bean
    public KafkaTemplate<Object, Object> genericKafkaTemplate(ProducerFactory<Object, Object> genericProducerFactory) {
        return new KafkaTemplate<>(genericProducerFactory);
    }
}
