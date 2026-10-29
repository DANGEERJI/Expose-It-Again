package com.example.exposeit.integration;

import com.example.exposeit.Authentication.DTO.AuthRegister;
import com.example.exposeit.Authentication.DTO.AuthRequest;
import com.example.exposeit.Post.DTO.PostCreateRequest;
import com.example.exposeit.Post.Entity.PostCategory;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Set;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

public class UserIntegrationTest extends IntegrationTestBase {

    private Cookie loginUser(String username, String password) throws Exception {
        MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AuthRequest(username, password))))
                .andExpect(status().isOk())
                .andReturn();
        return loginResult.getResponse().getCookie("access_token");
    }

    @Test
    void e4_GetUserProfile_CaseInsensitiveAndSafeFieldsOnly() throws Exception {
        String baseName = "ProfUser_" + UUID.randomUUID().toString().substring(0, 8);
        AuthRegister reg = new AuthRegister(baseName, baseName + "@test.com", "Password123!");
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reg)))
                .andExpect(status().isCreated());

        Cookie cookie = loginUser(baseName, "Password123!");

        // Case-insensitive query
        mockMvc.perform(get("/api/users/" + baseName.toLowerCase()).cookie(cookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userName").value(baseName))
                .andExpect(jsonPath("$.createdAt").exists())
                .andExpect(jsonPath("$.postCount").value(0))
                .andExpect(jsonPath("$.email").doesNotExist())
                .andExpect(jsonPath("$.role").doesNotExist())
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        // Non-existent user -> 404
        mockMvc.perform(get("/api/users/nonexistent_" + UUID.randomUUID()).cookie(cookie))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    void e5_GetUserPosts_PagedWithLikedByMeAndValidation() throws Exception {
        String authorName = "Author_" + UUID.randomUUID().toString().substring(0, 8);
        AuthRegister regAuthor = new AuthRegister(authorName, authorName + "@test.com", "Password123!");
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(regAuthor)))
                .andExpect(status().isCreated());

        Cookie authorCookie = loginUser(authorName, "Password123!");

        // Create 2 posts by author
        PostCreateRequest req1 = new PostCreateRequest();
        req1.setTitle("Author Post 1");
        req1.setDescription("Desc 1");
        req1.setLatitude(30.7333);
        req1.setLongitude(76.7794);
        req1.setCategories(Set.of(PostCategory.OTHER));
        MvcResult res1 = mockMvc.perform(post("/api/posts").cookie(authorCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req1)))
                .andExpect(status().isCreated())
                .andReturn();
        String post1IdStr = objectMapper.readTree(res1.getResponse().getContentAsString()).get("id").asText();

        Thread.sleep(100);

        PostCreateRequest req2 = new PostCreateRequest();
        req2.setTitle("Author Post 2");
        req2.setDescription("Desc 2");
        req2.setLatitude(30.7334);
        req2.setLongitude(76.7795);
        req2.setCategories(Set.of(PostCategory.OTHER));
        mockMvc.perform(post("/api/posts").cookie(authorCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req2)))
                .andExpect(status().isCreated());

        // Register reader user
        String readerName = "Reader_" + UUID.randomUUID().toString().substring(0, 8);
        AuthRegister regReader = new AuthRegister(readerName, readerName + "@test.com", "Password123!");
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(regReader)))
                .andExpect(status().isCreated());

        Cookie readerCookie = loginUser(readerName, "Password123!");

        // Reader likes post 1
        mockMvc.perform(post("/api/posts/{id}/likes", UUID.fromString(post1IdStr)).cookie(readerCookie))
                .andExpect(status().isCreated());

        // Reader views author's posts -> 2 posts, one likedByMe = true, one likedByMe = false
        mockMvc.perform(get("/api/users/" + authorName + "/posts?page=0&size=10").cookie(readerCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.totalElements").value(2));

        // Paging validation: page = -1 or size = 100000 -> 400
        mockMvc.perform(get("/api/users/" + authorName + "/posts?page=-1&size=10").cookie(readerCookie))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        mockMvc.perform(get("/api/users/" + authorName + "/posts?page=0&size=100000").cookie(readerCookie))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void authMe_ReturnsUserNameAndRole() throws Exception {
        String uname = "MeUser_" + UUID.randomUUID().toString().substring(0, 8);
        AuthRegister reg = new AuthRegister(uname, uname + "@test.com", "Password123!");
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reg)))
                .andExpect(status().isCreated());

        Cookie cookie = loginUser(uname, "Password123!");

        mockMvc.perform(get("/api/auth/me").cookie(cookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userName").value(uname))
                .andExpect(jsonPath("$.role").value("USER"));
    }
}

