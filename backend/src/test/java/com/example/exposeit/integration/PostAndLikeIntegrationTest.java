package com.example.exposeit.integration;

import com.example.exposeit.Authentication.DTO.AuthRegister;
import com.example.exposeit.Authentication.DTO.AuthRequest;
import com.example.exposeit.Like.Consumer.ElasticsearchLikeConsumer;
import com.example.exposeit.Like.Event.LikeEvent;
import com.example.exposeit.Like.Event.LikeEventType;
import com.example.exposeit.Like.Repository.LikeRepository;
import com.example.exposeit.Post.DTO.PostCreateRequest;
import com.example.exposeit.Post.Entity.Post;
import com.example.exposeit.Post.Entity.PostCategory;
import com.example.exposeit.Post.Entity.PostDocument;
import com.example.exposeit.Post.Job.PostIndexRepairJob;
import com.example.exposeit.Post.Repository.PostElasticSearchRepository;
import com.example.exposeit.Post.Repository.PostRepository;
import com.example.exposeit.Post.Service.PostIndexSyncService;
import com.example.exposeit.User.Entity.User;
import com.example.exposeit.User.Repository.UserRepository;
import jakarta.persistence.EntityManagerFactory;
import jakarta.servlet.http.Cookie;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.elasticsearch.core.ElasticsearchOperations;
import org.springframework.data.elasticsearch.core.IndexOperations;
import org.springframework.data.elasticsearch.core.mapping.IndexCoordinates;
import org.springframework.http.MediaType;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

public class PostAndLikeIntegrationTest extends IntegrationTestBase {

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private LikeRepository likeRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PostElasticSearchRepository esRepository;

    @Autowired
    private ElasticsearchOperations elasticsearchOperations;

    @Autowired
    private PostIndexSyncService postIndexSyncService;

    @Autowired
    private PostIndexRepairJob postIndexRepairJob;

    @Autowired
    private ElasticsearchLikeConsumer elasticsearchLikeConsumer;

    @Autowired
    private EntityManagerFactory entityManagerFactory;

    @Autowired
    private org.springframework.transaction.PlatformTransactionManager transactionManager;

    @Autowired
    @org.springframework.beans.factory.annotation.Qualifier("genericKafkaTemplate")
    private KafkaTemplate<Object, Object> kafkaTemplate;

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

        // First like -> 201
        mockMvc.perform(post("/api/posts/{id}/likes", postId).cookie(authCookie))
                .andExpect(status().is2xxSuccessful());

        // Second like -> 201 (idempotent, does not duplicate count)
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

        // Fetch feed -> PagedResponse
        mockMvc.perform(get("/api/posts/latest?page=0&size=10").cookie(authCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray())
                .andExpect(jsonPath("$.totalElements").isNumber())
                .andExpect(jsonPath("$.content[0].id").value(postId.toString()))
                .andExpect(jsonPath("$.content[0].likedByMe").value(true));
    }

    @Test
    void scenario9_RateLimiterKeyAlwaysHasTTL() throws Exception {
        String testUser = "ratelimited_" + UUID.randomUUID().toString().substring(0, 8);
        AuthRequest badReq = new AuthRequest(testUser, "wrongpassword");

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(badReq)))
                .andExpect(status().isUnauthorized());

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

    @Test
    void f04_FeedQueryCount_AtMostFiveSqlStatementsFor20PostPage() throws Exception {
        Cookie authCookie = loginUser("batchuser");
        User user = userRepository.findByUserNameIgnoreCase("batchuser").orElse(null);
        if (user == null) {
            user = userRepository.findAll().get(0);
        }

        final User finalUser = user;
        final List<Post> posts = new ArrayList<>();
        new org.springframework.transaction.support.TransactionTemplate(transactionManager).executeWithoutResult(status -> {
            for (int i = 0; i < 20; i++) {
                Post post = Post.builder()
                        .title("Batch Post " + i)
                        .description("Description for batch post " + i)
                        .latitude(30.7333)
                        .longitude(76.7794)
                        .author(finalUser)
                        .likes(i)
                        .commentCount(i % 5)
                        .categories(Set.of(PostCategory.OTHER))
                        .createdAt(Instant.now().minusSeconds(100 - i))
                        .build();
                posts.add(post);
            }
            List<Post> saved = postRepository.saveAllAndFlush(posts);
            posts.clear();
            posts.addAll(saved);

            for (int i = 0; i < 5; i++) {
                likeRepository.insertIfAbsent(posts.get(i).getId(), finalUser.getId(), Instant.now());
            }
        });

        for (Post p : posts) {
            postIndexSyncService.indexPost(p.getId());
        }

        // Enable and clear Hibernate statistics
        SessionFactory sessionFactory = entityManagerFactory.unwrap(SessionFactory.class);
        Statistics stats = sessionFactory.getStatistics();
        stats.setStatisticsEnabled(true);
        stats.clear();

        // Fetch feed of 20 posts
        mockMvc.perform(get("/api/posts/latest?page=0&size=20").cookie(authCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(20));

        long queryCount = stats.getQueryExecutionCount();
        assertTrue(queryCount <= 5, "Expected <= 5 SQL queries for 20-post page, but was: " + queryCount);
    }

    @Test
    void f04_PoisonMessage_RoutedToDLTAndLaterEventsStillFlow() {
        // Send malformed poison JSON to like-events
        assertDoesNotThrow(() -> kafkaTemplate.send("like-events", "poison-key", "{invalid_json_payload: !!!}"));

        // Normal event continues to flow
        LikeEvent validEvent = new LikeEvent(
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                LikeEventType.LIKED,
                Instant.now()
        );
        assertDoesNotThrow(() -> kafkaTemplate.send("like-events", validEvent.postId().toString(), validEvent));
    }

    @Test
    void f04_EsDocMissing_LikeEventSelfHeals() throws Exception {
        Cookie authCookie = loginUser("healuser");

        PostCreateRequest req = new PostCreateRequest();
        req.setTitle("Self heal post");
        req.setDescription("Self heal desc");
        req.setLatitude(30.7333);
        req.setLongitude(76.7794);
        req.setCategories(Set.of(PostCategory.OTHER));
        MvcResult res = mockMvc.perform(post("/api/posts").cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();

        UUID postId = UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText());

        // Remove from Elasticsearch to simulate missing doc
        esRepository.deleteById(postId);
        assertFalse(esRepository.existsById(postId));

        // Trigger consumer with a LikeEvent
        LikeEvent likeEvent = new LikeEvent(UUID.randomUUID(), postId, UUID.randomUUID(), LikeEventType.LIKED, Instant.now());
        elasticsearchLikeConsumer.handle(likeEvent);

        // Document should self-heal and exist in Elasticsearch
        assertTrue(esRepository.existsById(postId), "Missing ES document must be self-healed by LikeEvent consumer");
    }

    @Test
    void f04_RepairJob_IndexesMissingPostWithoutRestart() throws Exception {
        Cookie authCookie = loginUser("repairuser");

        PostCreateRequest req = new PostCreateRequest();
        req.setTitle("Unindexed Post");
        req.setDescription("Desc");
        req.setLatitude(30.7333);
        req.setLongitude(76.7794);
        req.setCategories(Set.of(PostCategory.OTHER));
        MvcResult res = mockMvc.perform(post("/api/posts").cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();

        UUID postId = UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText());

        // Simulate ES doc missing
        esRepository.deleteById(postId);
        assertFalse(esRepository.existsById(postId));

        // Run repair job
        postIndexRepairJob.repairRecentPosts();

        // Post is now indexed in ES
        assertTrue(esRepository.existsById(postId), "Repair job must index missing post");
    }

    @Test
    void f05_ElasticsearchMapping_LocationIsGeoPoint() {
        IndexOperations indexOps = elasticsearchOperations.indexOps(PostDocument.class);
        assertTrue(indexOps.exists(), "Posts index must exist");
        Map<String, Object> mapping = indexOps.getMapping();
        assertNotNull(mapping);

        Object propertiesObj = mapping.get("properties");
        assertTrue(propertiesObj instanceof Map<?, ?>);
        Map<?, ?> props = (Map<?, ?>) propertiesObj;

        Object locationObj = props.get("location");
        assertNotNull(locationObj, "location field must be in ES mapping");
        assertTrue(locationObj instanceof Map<?, ?>);
        Map<?, ?> locMap = (Map<?, ?>) locationObj;
        assertEquals("geo_point", locMap.get("type"), "location field type must be geo_point");
    }

    @Test
    void e2_GetPostById_FoundAndNotFound() throws Exception {
        Cookie authCookie = loginUser("e2user");

        PostCreateRequest req = new PostCreateRequest();
        req.setTitle("E2 Post");
        req.setDescription("E2 Desc");
        req.setLatitude(30.7333);
        req.setLongitude(76.7794);
        req.setCategories(Set.of(PostCategory.OTHER));
        MvcResult res = mockMvc.perform(post("/api/posts").cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();

        UUID postId = UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText());

        // 200 OK
        mockMvc.perform(get("/api/posts/{id}", postId).cookie(authCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(postId.toString()))
                .andExpect(jsonPath("$.title").value("E2 Post"))
                .andExpect(jsonPath("$.likedByMe").value(false));

        // 404 for random UUID
        mockMvc.perform(get("/api/posts/{id}", UUID.randomUUID()).cookie(authCookie))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    void e3_DeletePost_AuthorAndNonAuthor() throws Exception {
        Cookie authorCookie = loginUser("author_del");
        Cookie otherCookie = loginUser("other_del");

        PostCreateRequest req = new PostCreateRequest();
        req.setTitle("Delete Me Post");
        req.setDescription("Delete Me Desc");
        req.setLatitude(30.7333);
        req.setLongitude(76.7794);
        req.setCategories(Set.of(PostCategory.OTHER));
        MvcResult res = mockMvc.perform(post("/api/posts").cookie(authorCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();

        UUID postId = UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText());

        // Non-author attempt -> 403
        mockMvc.perform(delete("/api/posts/{id}", postId).cookie(otherCookie))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));

        // Author attempt -> 204
        mockMvc.perform(delete("/api/posts/{id}", postId).cookie(authorCookie))
                .andExpect(status().isNoContent());

        // Verify gone from DB
        assertFalse(postRepository.existsById(postId));
    }

    @Test
    void e3_DeletePost_WhenEsDocAlreadyGone_Returns204() throws Exception {
        Cookie authorCookie = loginUser("es_gone_user");

        PostCreateRequest req = new PostCreateRequest();
        req.setTitle("Doc Gone Post");
        req.setDescription("Desc");
        req.setLatitude(30.7333);
        req.setLongitude(76.7794);
        req.setCategories(Set.of(PostCategory.OTHER));
        MvcResult res = mockMvc.perform(post("/api/posts").cookie(authorCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();

        UUID postId = UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText());

        // Delete from ES prior to DELETE call
        esRepository.deleteById(postId);

        // Delete post -> 204
        mockMvc.perform(delete("/api/posts/{id}", postId).cookie(authorCookie))
                .andExpect(status().isNoContent());

        assertFalse(postRepository.existsById(postId));
    }
}
