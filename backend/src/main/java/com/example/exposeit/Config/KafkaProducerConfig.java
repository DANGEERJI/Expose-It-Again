package com.example.exposeit.Config;

import com.example.exposeit.Like.Event.LikeEvent;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.apache.kafka.clients.producer.ProducerConfig;
import org.apache.kafka.common.serialization.ByteArraySerializer;
import org.apache.kafka.common.serialization.Serializer;
import org.apache.kafka.common.serialization.StringSerializer;
import org.springframework.boot.kafka.autoconfigure.KafkaProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.core.DefaultKafkaProducerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.core.ProducerFactory;
import org.springframework.kafka.support.serializer.DelegatingByTypeSerializer;
import org.springframework.kafka.support.serializer.JsonSerializer;

import org.springframework.kafka.support.JacksonUtils;

import java.util.HashMap;
import java.util.Map;

@Configuration
public class KafkaProducerConfig {
    @Bean
    public ObjectMapper objectMapper() {
        ObjectMapper mapper = JacksonUtils.enhancedObjectMapper();
        mapper.registerModule(new com.fasterxml.jackson.datatype.jsr310.JavaTimeModule());
        mapper.disable(com.fasterxml.jackson.databind.SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
        return mapper;
    }

    @Bean
    public ProducerFactory<String, LikeEvent> likeProducerFactory(KafkaProperties kafkaProperties, ObjectMapper objectMapper) {
        Map<String, Object> props = kafkaProperties.buildProducerProperties();
        props.remove(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG);
        props.remove(ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG);
        return new DefaultKafkaProducerFactory<>(props, new StringSerializer(), new JsonSerializer<>(objectMapper));
    }

    @Bean
    public KafkaTemplate<String, LikeEvent> likeKafkaTemplate(ProducerFactory<String, LikeEvent> likeProducerFactory) {
        return new KafkaTemplate<>(likeProducerFactory);
    }

    @Bean
    public ProducerFactory<Object, Object> genericProducerFactory(KafkaProperties kafkaProperties, ObjectMapper objectMapper) {
        Map<String, Object> props = kafkaProperties.buildProducerProperties();
        props.put(ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class);
        props.remove(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG);
        JsonSerializer<Object> jsonSerializer = new JsonSerializer<>(objectMapper);
        ByteArraySerializer byteArraySerializer = new ByteArraySerializer();
        Serializer<Object> dltSerializer = (topic, data) -> {
            if (data == null) {
                return null;
            }
            if (data instanceof byte[] bytes) {
                return byteArraySerializer.serialize(topic, bytes);
            }
            return jsonSerializer.serialize(topic, data);
        };
        DefaultKafkaProducerFactory<Object, Object> factory = new DefaultKafkaProducerFactory<>(props);
        factory.setValueSerializer(dltSerializer);
        return factory;
    }

    @Bean
    public KafkaTemplate<Object, Object> genericKafkaTemplate(ProducerFactory<Object, Object> genericProducerFactory) {
        return new KafkaTemplate<>(genericProducerFactory);
    }
}
