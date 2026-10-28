package com.example.exposeit.post;

import com.example.exposeit.Post.DTO.PostCreateRequest;
import com.example.exposeit.Post.DTO.PostResponse;
import com.example.exposeit.Post.Entity.Post;
import com.example.exposeit.Post.Entity.PostCategory;
import com.example.exposeit.Post.Entity.PostDocument;
import com.example.exposeit.Post.Repository.PostCommentCountView;
import com.example.exposeit.Post.Repository.PostElasticSearchRepository;
import com.example.exposeit.Post.Repository.PostRepository;
import com.example.exposeit.Post.Service.PostService;
import com.example.exposeit.User.Entity.User;
import com.example.exposeit.User.Repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PostServiceTest {

    @Mock
    private PostRepository postRepository;

    @Mock
    private PostElasticSearchRepository esRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private org.springframework.context.ApplicationEventPublisher eventPublisher;

    @InjectMocks
    private PostService postService;

    private User user;

    @BeforeEach
    void setUp() {
        user = User.builder()
                .id(UUID.randomUUID())
                .userName("postauthor")
                .email("author@example.com")
                .build();
    }

    @Test
    void createPost_SavesToPostgresAndPublishesEvent() {
        when(userRepository.findByUserName("postauthor")).thenReturn(Optional.of(user));

        Post savedPost = Post.builder()
                .id(UUID.randomUUID())
                .title("Pothole on Main St")
                .description("Dangerous road hazard")
                .latitude(37.7749)
                .longitude(-122.4194)
                .categories(Set.of(PostCategory.INFRASTRUCTURE))
                .mediaFiles(List.of("https://example.com/img.jpg"))
                .author(user)
                .createdAt(Instant.now())
                .likes(0)
                .commentCount(5)
                .build();

        when(postRepository.saveAndFlush(any(Post.class))).thenReturn(savedPost);

        PostCreateRequest request = new PostCreateRequest();
        request.setTitle("Pothole on Main St");
        request.setDescription("Dangerous road hazard");
        request.setLatitude(37.7749);
        request.setLongitude(-122.4194);
        request.setCategories(Set.of(PostCategory.INFRASTRUCTURE));
        request.setMediaFiles(List.of("https://example.com/img.jpg"));

        PostResponse response = postService.createPost(request, "postauthor");

        assertNotNull(response);
        assertEquals("Pothole on Main St", response.getTitle());
        assertEquals("postauthor", response.getAuthorName());
        assertEquals(0, response.getLikes());
        assertEquals(5, response.getCommentCount());

        verify(postRepository, times(1)).saveAndFlush(any(Post.class));
        verify(eventPublisher, times(1)).publishEvent(any(com.example.exposeit.Post.Event.PostCreatedEvent.class));
    }


    @Test
    void getGlobalTrending_QueriesElasticsearchAndEnrichesWithCommentCounts() {
        UUID postId = UUID.randomUUID();
        PostDocument doc = PostDocument.builder()
                .id(postId)
                .title("Trending Issue")
                .description("Lots of likes")
                .authorName("postauthor")
                .latitude(37.7749)
                .longitude(-122.4194)
                .categories(Set.of("INFRASTRUCTURE"))
                .likes(42)
                .createdAtEpoch(System.currentTimeMillis())
                .build();

        when(esRepository.findAll(any(PageRequest.class)))
                .thenReturn(new PageImpl<>(List.of(doc)));

        PostCommentCountView countView = mock(PostCommentCountView.class);
        when(countView.getId()).thenReturn(postId);
        when(countView.getCommentCount()).thenReturn(7);
        when(postRepository.findCommentCountsByIdIn(List.of(postId))).thenReturn(List.of(countView));

        List<PostResponse> results = postService.getGlobalTrending(0, 10);

        assertEquals(1, results.size());
        assertEquals("Trending Issue", results.get(0).getTitle());
        assertEquals(42, results.get(0).getLikes());
        assertEquals(7, results.get(0).getCommentCount());

        verify(postRepository, times(1)).findCommentCountsByIdIn(List.of(postId));
    }
}
