package com.example.exposeit.comment;

import com.example.exposeit.Comment.Event.CommentEvent;
import com.example.exposeit.Comment.Event.CommentEventType;
import org.apache.kafka.common.header.Headers;
import org.apache.kafka.common.header.internals.RecordHeaders;
import org.junit.jupiter.api.Test;
import org.springframework.kafka.support.serializer.ErrorHandlingDeserializer;
import org.springframework.kafka.support.serializer.JsonDeserializer;
import org.springframework.kafka.support.serializer.JsonSerializer;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class CommentKafkaSerializationTest {

    @Test
    void testCommentEvent_SerializationAndDeserialization_WithTrustedPackages() {
        UUID eventId = UUID.randomUUID();
        UUID commentId = UUID.randomUUID();
        UUID postId = UUID.randomUUID();

        CommentEvent event = new CommentEvent(
                eventId,
                commentId,
                postId,
                CommentEventType.CREATED
        );

        // 1. Serialize using standard Spring Kafka JsonSerializer
        JsonSerializer<CommentEvent> serializer = new JsonSerializer<>();
        Headers headers = new RecordHeaders();
        byte[] bytes = serializer.serialize("comment-events", headers, event);
        assertNotNull(bytes);

        // 2. Deserialize using ErrorHandlingDeserializer configured with trusted packages
        Map<String, Object> props = new HashMap<>();
        props.put(ErrorHandlingDeserializer.VALUE_DESERIALIZER_CLASS, JsonDeserializer.class.getName());
        props.put(JsonDeserializer.TRUSTED_PACKAGES, "java.util,java.lang,com.example.exposeit.Comment.Event,com.example.exposeit.Comment.Event.*");

        ErrorHandlingDeserializer<CommentEvent> deserializer = new ErrorHandlingDeserializer<>();
        deserializer.configure(props, false);

        CommentEvent deserialized = deserializer.deserialize("comment-events", headers, bytes);

        assertNotNull(deserialized, "CommentEvent should deserialize successfully when package is trusted");
        assertEquals(eventId, deserialized.eventId());
        assertEquals(commentId, deserialized.commentId());
        assertEquals(postId, deserialized.postId());
        assertEquals(CommentEventType.CREATED, deserialized.type());

        serializer.close();
        deserializer.close();
    }

    @Test
    void testErrorHandlingDeserializer_GracefullyHandlesBadPayload() {
        Headers headers = new RecordHeaders();
        byte[] invalidBytes = "not-json".getBytes();

        Map<String, Object> props = new HashMap<>();
        props.put(ErrorHandlingDeserializer.VALUE_DESERIALIZER_CLASS, JsonDeserializer.class.getName());
        props.put(JsonDeserializer.TRUSTED_PACKAGES, "com.example.exposeit.Comment.Event");

        ErrorHandlingDeserializer<CommentEvent> deserializer = new ErrorHandlingDeserializer<>();
        deserializer.configure(props, false);

        // ErrorHandlingDeserializer returns null on deserialization failure instead of throwing unhandled exception
        CommentEvent result = deserializer.deserialize("comment-events", headers, invalidBytes);
        assertNull(result, "ErrorHandlingDeserializer should return null on invalid payload and attach header for DLT recovery");

        deserializer.close();
    }
}
