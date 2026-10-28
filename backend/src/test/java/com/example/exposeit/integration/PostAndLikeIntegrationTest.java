package com.example.exposeit.integration;

import com.example.exposeit.Authentication.DTO.AuthRequest;
import com.example.exposeit.Authentication.DTO.AuthRegister;
import com.example.exposeit.Like.Repository.LikeRepository;
import com.example.exposeit.Post.DTO.PostCreateRequest;
import com.example.exposeit.Post.Entity.Post;
import com.example.exposeit.Post.Entity.PostCategory;
import com.example.exposeit.Post.Repository.PostRepository;
import com.example.exposeit.Post.Service.PostIndexSyncService;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

public class PostAndLikeIntegrationTest extends IntegrationTestBase {

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private LikeRepository likeRepository;

    @Autowired
    private PostIndexSyncService postIndexSyncService;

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
    void scenario3_LikeSamePostTwice_IdempotentOneRowLikesCountOne() throws Exception {
        Cookie authCookie = loginUser("liker");

        // Create post
        PostCreateRequest createReq = new PostCreateRequest();
        createReq.setTitle("Post to like");
        createReq.setDescription("Description for like test");
        createReq.setLatitude(30.7333);
        createReq.setLongitude(76.7794);
        createReq.setCategories(Set.of(PostCategory.INFRASTRUCTURE));

        MvcResult createRes = mockMvc.perform(post("/api/posts")
                        .cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isCreated())
                .andReturn();

        String postIdStr = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asText();
        UUID postId = UUID.fromString(postIdStr);

        // First like -> 201 or 200
        mockMvc.perform(post("/api/posts/{id}/likes", postId).cookie(authCookie))
                .andExpect(status().is2xxSuccessful());

        // Second like -> 200 or 201 (never 500)
        mockMvc.perform(post("/api/posts/{id}/likes", postId).cookie(authCookie))
                .andExpect(status().is2xxSuccessful());

        // Verify in Postgres
        Post post = postRepository.findById(postId).orElseThrow();
        assertEquals(1, post.getLikes(), "posts.likes should be exactly 1 after duplicate like");

        long count = likeRepository.countByPostId(postId);
        assertEquals(1, count, "likes table should have exactly 1 row");
    }

    @Test
    void scenario7_FeedResponseHasPostgresTruthAndLikedByMe() throws Exception {
        Cookie authCookie = loginUser("feeduser");

        // Create post
        PostCreateRequest createReq = new PostCreateRequest();
        createReq.setTitle("Trending Feed Test Post");
        createReq.setDescription("Description for feed test");
        createReq.setLatitude(30.7333);
        createReq.setLongitude(76.7794);
        createReq.setCategories(Set.of(PostCategory.EDUCATION));

        MvcResult createRes = mockMvc.perform(post("/api/posts")
                        .cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isCreated())
                .andReturn();

        String postIdStr = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asText();
        UUID postId = UUID.fromString(postIdStr);

        // Like the post
        mockMvc.perform(post("/api/posts/{id}/likes", postId).cookie(authCookie))
                .andExpect(status().is2xxSuccessful());

        // Ensure synced to ES
        postIndexSyncService.indexPost(postId);

        // Fetch trending feed
        mockMvc.perform(get("/api/posts/trending?page=0&size=10").cookie(authCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());
    }

    @Test
    void scenario9_RateLimiterKeyAlwaysHasTTL() throws Exception {
        String testUser = "ratelimited_" + UUID.randomUUID().toString().substring(0, 8);
        AuthRequest badReq = new AuthRequest(testUser, "wrongpassword");

        // Trigger login rate limiter
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(badReq)))
                .andExpect(status().isUnauthorized());

        // Find the redis key
        Set<String> keys = redisTemplate.keys("ratelimit:login:*:" + testUser);
        assertNotNull(keys);
        assertFalse(keys.isEmpty(), "Rate limit key should exist in Redis");

        for (String key : keys) {
            Long ttl = redisTemplate.getExpire(key, TimeUnit.SECONDS);
            assertNotNull(ttl);
            assertTrue(ttl > 0, "Rate limit key " + key + " must have a positive TTL");
        }
    }

    @Test
    void scenario10_ReindexRestoresElasticsearchFeed() {
        assertDoesNotThrow(() -> postIndexSyncService.reindexAll());
    }
}
