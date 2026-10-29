package com.example.exposeit.integration;

import com.example.exposeit.Authentication.DTO.AuthRegister;
import com.example.exposeit.Authentication.DTO.AuthRequest;
import com.example.exposeit.Post.DTO.PostCreateRequest;
import com.example.exposeit.Post.DTO.PostResponse;
import com.example.exposeit.Post.Entity.Post;
import com.example.exposeit.Post.Entity.PostCategory;
import com.example.exposeit.Post.Job.StateBackfillJob;
import com.example.exposeit.Post.Repository.PostRepository;
import com.example.exposeit.Post.Service.PostIndexSyncService;
import com.example.exposeit.State.DTO.StateSummaryResponse;
import com.example.exposeit.State.Service.StateService;
import com.example.exposeit.User.Entity.User;
import com.example.exposeit.User.Repository.UserRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MvcResult;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@TestPropertySource(properties = "exposeit.geo.backfill-on-startup=true")
public class Phase0ABackendIntegrationTest extends IntegrationTestBase {

    @Autowired
    private PostRepository postRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PostIndexSyncService postIndexSyncService;

    @Autowired
    private StateBackfillJob stateBackfillJob;

    @Autowired
    private StateService stateService;

    private Cookie loginUser(String prefix) throws Exception {
        String uname = prefix + "_" + UUID.randomUUID().toString().substring(0, 8);
        AuthRegister reg = new AuthRegister(uname, uname + "@phase0a.com", "Password123!");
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
    @DisplayName("P0-14: Create post in Punjab -> response has state=IN-PB and stateName=Punjab")
    void testCreatePostInPunjab_ReturnsStateINPB() throws Exception {
        Cookie authCookie = loginUser("punjab_poster");

        // Mohali, Punjab: 30.7046, 76.7179
        PostCreateRequest createReq = new PostCreateRequest();
        createReq.setTitle("Mohali Sector 70 Road Repair");
        createReq.setDescription("Major potholes after monsoon");
        createReq.setLatitude(30.7046);
        createReq.setLongitude(76.7179);
        createReq.setCategories(Set.of(PostCategory.INFRASTRUCTURE));

        MvcResult result = mockMvc.perform(post("/api/posts")
                        .cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.state").value("IN-PB"))
                .andExpect(jsonPath("$.stateName").value("Punjab"))
                .andReturn();

        PostResponse postRes = objectMapper.readValue(result.getResponse().getContentAsString(), PostResponse.class);
        assertEquals("IN-PB", postRes.getState());
        assertEquals("Punjab", postRes.getStateName());

        // Verify in Postgres
        UUID postId = UUID.fromString(postRes.getId());
        Post saved = postRepository.findById(postId).orElseThrow();
        assertEquals("IN-PB", saved.getState());
    }

    @Test
    @DisplayName("P0-14: Create post in London -> 400 Location must be within India")
    void testCreatePostInLondon_ReturnsBadRequest() throws Exception {
        Cookie authCookie = loginUser("london_poster");

        // London: 51.5074, -0.1278
        PostCreateRequest createReq = new PostCreateRequest();
        createReq.setTitle("London Trafalgar Square");
        createReq.setDescription("Testing foreign boundary rejection");
        createReq.setLatitude(51.5074);
        createReq.setLongitude(-0.1278);
        createReq.setCategories(Set.of(PostCategory.OTHER));

        mockMvc.perform(post("/api/posts")
                        .cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Location must be within India"))
                .andExpect(jsonPath("$.errors.latitude").value("Location must be within India"));
    }

    @Test
    @DisplayName("P0-14: GET /api/posts?state=IN-PB&categories=GARBAGE&q=pothole returns only matching posts")
    void testUnifiedFeed_FilteredByStateCategoryAndQ() throws Exception {
        Cookie authCookie = loginUser("feed_tester");

        // Target: Punjab, GARBAGE, title has "pothole"
        PostCreateRequest req1 = new PostCreateRequest();
        req1.setTitle("Massive pothole full of garbage in Mohali");
        req1.setDescription("Sanitation issue on street");
        req1.setLatitude(30.7046);
        req1.setLongitude(76.7179);
        req1.setCategories(Set.of(PostCategory.GARBAGE));

        // Punjab, INFRASTRUCTURE, title has "pothole" (different category)
        PostCreateRequest req2 = new PostCreateRequest();
        req2.setTitle("Pothole on highway near Ludhiana");
        req2.setDescription("Bridge expansion joint");
        req2.setLatitude(30.9010);
        req2.setLongitude(75.8573);
        req2.setCategories(Set.of(PostCategory.INFRASTRUCTURE));

        // Delhi (IN-DL), GARBAGE, title has "pothole" (different state)
        PostCreateRequest req3 = new PostCreateRequest();
        req3.setTitle("Delhi pothole and trash dump");
        req3.setDescription("Near Connaught Place");
        req3.setLatitude(28.6139);
        req3.setLongitude(77.2090);
        req3.setCategories(Set.of(PostCategory.GARBAGE));

        mockMvc.perform(post("/api/posts").cookie(authCookie).contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(req1)))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/posts").cookie(authCookie).contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(req2)))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/posts").cookie(authCookie).contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(req3)))
                .andExpect(status().isCreated());

        // Sync ES index
        postIndexSyncService.reindexAll();

        // Query unified feed
        MvcResult searchRes = mockMvc.perform(get("/api/posts")
                        .cookie(authCookie)
                        .param("state", "IN-PB")
                        .param("categories", "GARBAGE")
                        .param("q", "pothole"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray())
                .andReturn();

        String json = searchRes.getResponse().getContentAsString();
        Map<String, Object> respMap = objectMapper.readValue(json, new TypeReference<>() {});
        List<?> content = (List<?>) respMap.get("content");

        assertFalse(content.isEmpty(), "Expected at least 1 matching post");
        for (Object item : content) {
            @SuppressWarnings("unchecked")
            Map<String, Object> postMap = (Map<String, Object>) item;
            assertEquals("IN-PB", postMap.get("state"));
            @SuppressWarnings("unchecked")
            List<String> categories = (List<String>) postMap.get("categories");
            assertTrue(categories.contains("GARBAGE"), "Expected GARBAGE category");
            String title = (String) postMap.get("title");
            assertTrue(title.toLowerCase().contains("pothole"));
        }
    }

    @Test
    @DisplayName("P0-14: lat without lon -> 400; lon without lat -> 400")
    void testLatWithoutLon_Returns400() throws Exception {
        Cookie authCookie = loginUser("latlon_tester");

        mockMvc.perform(get("/api/posts")
                        .cookie(authCookie)
                        .param("lat", "30.7046"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("lat and lon must both be provided or neither"));

        mockMvc.perform(get("/api/posts")
                        .cookie(authCookie)
                        .param("lon", "76.7179"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("lat and lon must both be provided or neither"));
    }

    @Test
    @DisplayName("P0-14: sort=relevance without q -> 400")
    void testSortRelevanceWithoutQ_Returns400() throws Exception {
        Cookie authCookie = loginUser("sort_tester");

        mockMvc.perform(get("/api/posts")
                        .cookie(authCookie)
                        .param("sort", "relevance"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("sort=relevance is only allowed when search query 'q' is provided"));
    }

    @Test
    @DisplayName("P0-14: GET /api/states returns 36 entries and counts match")
    void testGetStates_Returns36EntriesAndCountsMatch() throws Exception {
        Cookie authCookie = loginUser("states_tester");

        // Clear cache so current DB counts are computed
        stateService.clearCache();

        MvcResult result = mockMvc.perform(get("/api/states")
                        .cookie(authCookie))
                .andExpect(status().isOk())
                .andReturn();

        List<StateSummaryResponse> states = objectMapper.readValue(
                result.getResponse().getContentAsString(),
                new TypeReference<>() {}
        );

        assertEquals(36, states.size(), "Must return all 36 states/UTs");

        // Verify alphabetical sorting by name
        for (int i = 0; i < states.size() - 1; i++) {
            assertTrue(states.get(i).name().compareToIgnoreCase(states.get(i + 1).name()) <= 0,
                    "States must be sorted by name: " + states.get(i).name() + " vs " + states.get(i + 1).name());
        }

        // Verify count of posts in Punjab matches what exists in DB
        long dbPunjabCount = postRepository.findAll().stream()
                .filter(p -> "IN-PB".equals(p.getState()))
                .count();

        StateSummaryResponse punjab = states.stream()
                .filter(s -> "IN-PB".equals(s.code()))
                .findFirst()
                .orElseThrow();

        assertEquals(dbPunjabCount, punjab.postCount(), "State postCount must match Postgres counts");
    }

    @Test
    @DisplayName("P0-14: Startup backfill resolves legacy rows where state IS NULL")
    void testBackfillResolvesLegacyRows() throws Exception {
        loginUser("legacy_author");
        User author = userRepository.findAll().stream().findFirst().orElseThrow();

        // Directly insert a legacy post with state = NULL at Mumbai (19.0760, 72.8777)
        Post legacyPost = Post.builder()
                .title("Legacy Mumbai Post without State")
                .description("Created before state column existed")
                .latitude(19.0760)
                .longitude(72.8777)
                .state(null)
                .author(author)
                .categories(Set.of(PostCategory.OTHER))
                .likes(0)
                .build();

        legacyPost = postRepository.saveAndFlush(legacyPost);
        assertNull(legacyPost.getState(), "Legacy post initially has NULL state");

        // Trigger backfill
        stateBackfillJob.runBackfill();

        // Verify post state is now resolved to IN-MH (Maharashtra)
        Post backfilled = postRepository.findById(legacyPost.getId()).orElseThrow();
        assertEquals("IN-MH", backfilled.getState(), "Backfill job must resolve Mumbai post to IN-MH");
    }
}
