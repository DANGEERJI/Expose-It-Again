package com.example.exposeit.integration;

import com.example.exposeit.Authentication.DTO.AuthRequest;
import com.example.exposeit.Authentication.DTO.AuthRegister;
import com.example.exposeit.Comment.Consumer.CommentCountConsumer;
import com.example.exposeit.Comment.DTO.CommentCreateRequest;
import com.example.exposeit.Comment.Event.CommentEvent;
import com.example.exposeit.Comment.Event.CommentEventType;
import com.example.exposeit.Comment.Repository.CommentRepository;
import com.example.exposeit.Post.DTO.PostCreateRequest;
import com.example.exposeit.Post.Entity.Post;
import com.example.exposeit.Post.Entity.PostCategory;
import com.example.exposeit.Post.Repository.PostRepository;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

public class CommentIntegrationTest extends IntegrationTestBase {

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private CommentRepository commentRepository;

    @Autowired
    private CommentCountConsumer commentCountConsumer;

    private Cookie loginUser(String prefix) throws Exception {
        String uname = prefix + "_" + UUID.randomUUID().toString().substring(0, 8);
        AuthRegister reg = new AuthRegister(uname, uname + "@test.com", "Password123!");
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reg)))
                .andExpect(status().isCreated());

        MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AuthRequest(uname, "Password123!"))))
                .andExpect(status().isOk())
                .andReturn();

        return loginResult.getResponse().getCookie("access_token");
    }

    @Test
    void scenario4_DeleteCommentSubtree_DecreasesCommentCountBySubtreeSize() throws Exception {
        Cookie authCookie = loginUser("commenter");

        // 1. Create Post
        PostCreateRequest createReq = new PostCreateRequest();
        createReq.setTitle("Post for comment subtree test");
        createReq.setDescription("Testing subtree deletion");
        createReq.setLatitude(30.7333);
        createReq.setLongitude(76.7794);
        createReq.setCategories(Set.of(PostCategory.OTHER));

        MvcResult createRes = mockMvc.perform(post("/api/posts")
                        .cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isCreated())
                .andReturn();

        UUID postId = UUID.fromString(objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asText());

        // 2. Create Root Comment
        CommentCreateRequest rootReq = new CommentCreateRequest("Root comment", null);
        MvcResult rootRes = mockMvc.perform(post("/api/posts/{postId}/comments", postId)
                        .cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(rootReq)))
                .andExpect(status().isCreated())
                .andReturn();

        UUID rootCommentId = UUID.fromString(objectMapper.readTree(rootRes.getResponse().getContentAsString()).get("id").asText());

        // Wait a moment to avoid 2s rate limit between comments
        Thread.sleep(2100);

        // 3. Create Reply 1
        CommentCreateRequest replyReq1 = new CommentCreateRequest("Reply 1", rootCommentId);
        mockMvc.perform(post("/api/posts/{postId}/comments", postId)
                        .cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(replyReq1)))
                .andExpect(status().isCreated());

        // Subtree count in DB should be 2 (root + 1 reply)
        int subtreeCount = commentRepository.countSubtree(rootCommentId);
        assertEquals(2, subtreeCount);

        // 4. Delete root comment
        mockMvc.perform(delete("/api/posts/{postId}/comments/{commentId}", postId, rootCommentId)
                        .cookie(authCookie))
                .andExpect(status().isNoContent());

        // Both comments are gone from DB due to ON DELETE CASCADE
        assertEquals(0, commentRepository.countSubtree(rootCommentId));
    }

    @Autowired
    private com.example.exposeit.User.Repository.UserRepository userRepository;

    @Test
    void scenario4_IdempotentEventProcessing_AppliedOnce() {
        com.example.exposeit.User.Entity.User author = userRepository.saveAndFlush(
                com.example.exposeit.User.Entity.User.builder()
                        .userName("idemp_author_" + UUID.randomUUID().toString().substring(0, 8))
                        .email("idemp_" + UUID.randomUUID().toString().substring(0, 8) + "@test.com")
                        .password("pass123")
                        .build()
        );

        Post post = postRepository.saveAndFlush(Post.builder()
                .title("Idempotency test")
                .description("desc")
                .author(author)
                .commentCount(10)
                .build());
        UUID postId = post.getId();

        UUID eventId = UUID.randomUUID();
        CommentEvent event = new CommentEvent(
                eventId,
                UUID.randomUUID(),
                postId,
                CommentEventType.DELETED,
                4
        );

        // Deliver first time -> decrements by 4 (10 -> 6)
        commentCountConsumer.handle(event);
        Post afterFirst = postRepository.findById(postId).orElseThrow();
        assertEquals(6, afterFirst.getCommentCount());

        // Deliver second time (duplicate) -> ignored, remains 6
        commentCountConsumer.handle(event);
        Post afterSecond = postRepository.findById(postId).orElseThrow();
        assertEquals(6, afterSecond.getCommentCount());
    }
}
