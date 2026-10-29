package com.example.exposeit.comment;

import com.example.exposeit.Comment.Controller.CommentController;
import com.example.exposeit.Comment.DTO.CommentCreateRequest;
import com.example.exposeit.Comment.DTO.CommentResponse;
import com.example.exposeit.Comment.Exception.CommentNotFoundException;
import com.example.exposeit.Comment.Exception.InvalidParentCommentException;
import com.example.exposeit.Comment.Exception.RateLimitExceededException;
import com.example.exposeit.Comment.Service.CommentService;
import com.example.exposeit.Global.Advice.GlobalExceptionHandler;
import com.example.exposeit.Global.DTO.PagedResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import com.fasterxml.jackson.core.JsonGenerator;
import com.fasterxml.jackson.databind.JsonSerializer;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializerProvider;
import com.fasterxml.jackson.databind.module.SimpleModule;
import org.springframework.data.web.PageableHandlerMethodArgumentResolver;
import org.springframework.http.converter.json.MappingJackson2HttpMessageConverter;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.io.IOException;
import java.security.Principal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
class CommentControllerTest {

    @Mock
    private CommentService commentService;

    @InjectMocks
    private CommentController commentController;

    private MockMvc mockMvc;
    private Principal principal;

    @BeforeEach
    void setUp() {
        SimpleModule timeModule = new SimpleModule();
        timeModule.addSerializer(Instant.class, new JsonSerializer<>() {
            @Override
            public void serialize(Instant value, JsonGenerator gen, SerializerProvider serializers) throws IOException {
                gen.writeString(value.toString());
            }
        });
        timeModule.addSerializer(LocalDateTime.class, new JsonSerializer<>() {
            @Override
            public void serialize(LocalDateTime value, JsonGenerator gen, SerializerProvider serializers) throws IOException {
                gen.writeString(value.toString());
            }
        });

        ObjectMapper objectMapper = new ObjectMapper();
        objectMapper.registerModule(timeModule);
        MappingJackson2HttpMessageConverter converter = new MappingJackson2HttpMessageConverter(objectMapper);

        mockMvc = MockMvcBuilders.standaloneSetup(commentController)
                .setControllerAdvice(new GlobalExceptionHandler())
                .setMessageConverters(converter)
                .setCustomArgumentResolvers(new PageableHandlerMethodArgumentResolver())
                .build();

        principal = () -> "testuser";
    }

    @Test
    void create_ValidRequest_Returns201Created() throws Exception {
        UUID postId = UUID.randomUUID();
        UUID commentId = UUID.randomUUID();
        CommentResponse response = new CommentResponse(
                commentId, "Great post!", "testuser", null, 0, 0, Instant.now(), List.of()
        );

        when(commentService.createComment(eq(postId), any(CommentCreateRequest.class), eq("testuser")))
                .thenReturn(response);

        mockMvc.perform(post("/api/posts/{postId}/comments", postId)
                        .principal(principal)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\": \"Great post!\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(commentId.toString()))
                .andExpect(jsonPath("$.content").value("Great post!"))
                .andExpect(jsonPath("$.authorUsername").value("testuser"))
                .andExpect(jsonPath("$.replyCount").value(0));
    }

    @Test
    void create_BlankContent_Returns400BadRequest() throws Exception {
        UUID postId = UUID.randomUUID();

        mockMvc.perform(post("/api/posts/{postId}/comments", postId)
                        .principal(principal)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\": \"\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void create_PostNotFound_Returns404NotFound() throws Exception {
        UUID postId = UUID.randomUUID();
        when(commentService.createComment(eq(postId), any(CommentCreateRequest.class), eq("testuser")))
                .thenThrow(new CommentNotFoundException("Post not found"));

        mockMvc.perform(post("/api/posts/{postId}/comments", postId)
                        .principal(principal)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\": \"Hello\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    void create_RateLimitExceeded_Returns429TooManyRequests() throws Exception {
        UUID postId = UUID.randomUUID();
        when(commentService.createComment(eq(postId), any(CommentCreateRequest.class), eq("testuser")))
                .thenThrow(new RateLimitExceededException("Too many requests", 2));

        mockMvc.perform(post("/api/posts/{postId}/comments", postId)
                        .principal(principal)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\": \"Hello\"}"))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().string("Retry-After", "2"))
                .andExpect(jsonPath("$.status").value(429));
    }

    @Test
    void create_InvalidParentComment_Returns400BadRequest() throws Exception {
        UUID postId = UUID.randomUUID();
        when(commentService.createComment(eq(postId), any(CommentCreateRequest.class), eq("testuser")))
                .thenThrow(new InvalidParentCommentException("Parent not found"));

        mockMvc.perform(post("/api/posts/{postId}/comments", postId)
                        .principal(principal)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\": \"Reply\", \"parentCommentId\": \"" + UUID.randomUUID() + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void getRoots_Returns200OkWithPagedResponse() throws Exception {
        UUID postId = UUID.randomUUID();
        CommentResponse c1 = new CommentResponse(
                UUID.randomUUID(), "Root 1", "user1", null, 0, 2, Instant.now(), List.of()
        );
        PagedResponse<CommentResponse> pagedResponse = new PagedResponse<>(
                List.of(c1), 0, 20, 1L, 1, true
        );
        when(commentService.getRootComments(eq(postId), eq(PageRequest.of(0, 20))))
                .thenReturn(pagedResponse);

        mockMvc.perform(get("/api/posts/{postId}/comments", postId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].content").value("Root 1"))
                .andExpect(jsonPath("$.content[0].replyCount").value(2))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.last").value(true));
    }

    @Test
    void getReplies_Returns200OkWithList() throws Exception {
        UUID postId = UUID.randomUUID();
        UUID parentId = UUID.randomUUID();
        CommentResponse r1 = new CommentResponse(
                UUID.randomUUID(), "Reply 1", "user2", parentId, 1, 0, Instant.now(), List.of()
        );
        when(commentService.getReplies(eq(postId), eq(parentId))).thenReturn(List.of(r1));

        mockMvc.perform(get("/api/posts/{postId}/comments/{commentId}/replies", postId, parentId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].content").value("Reply 1"));
    }

    @Test
    void getRoots_NegativePage_Returns400BadRequest() throws Exception {
        UUID postId = UUID.randomUUID();
        mockMvc.perform(get("/api/posts/{postId}/comments?page=-1&size=10", postId))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void getRoots_ZeroSize_Returns400BadRequest() throws Exception {
        UUID postId = UUID.randomUUID();
        mockMvc.perform(get("/api/posts/{postId}/comments?page=0&size=0", postId))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void getRoots_OversizedSize_Returns400BadRequest() throws Exception {
        UUID postId = UUID.randomUUID();
        mockMvc.perform(get("/api/posts/{postId}/comments?page=0&size=100000", postId))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void delete_Owner_Returns204NoContent() throws Exception {
        UUID postId = UUID.randomUUID();
        UUID commentId = UUID.randomUUID();
        doNothing().when(commentService).deleteComment(postId, commentId, "testuser");

        mockMvc.perform(delete("/api/posts/{postId}/comments/{commentId}", postId, commentId)
                        .principal(principal))
                .andExpect(status().isNoContent());
    }

    @Test
    void delete_NonOwner_Returns403Forbidden() throws Exception {
        UUID postId = UUID.randomUUID();
        UUID commentId = UUID.randomUUID();
        doThrow(new AccessDeniedException("You do not own this comment"))
                .when(commentService).deleteComment(postId, commentId, "testuser");

        mockMvc.perform(delete("/api/posts/{postId}/comments/{commentId}", postId, commentId)
                        .principal(principal))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));
    }
}
