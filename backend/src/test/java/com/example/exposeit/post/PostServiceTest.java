package com.example.exposeit.post;

import com.example.exposeit.Global.DTO.PagedResponse;
import com.example.exposeit.Like.Repository.LikeRepository;
import com.example.exposeit.Post.DTO.PostCreateRequest;
import com.example.exposeit.Post.DTO.PostResponse;
import com.example.exposeit.Post.Entity.Post;
import com.example.exposeit.Post.Entity.PostCategory;
import com.example.exposeit.Post.Entity.PostDocument;
import com.example.exposeit.Post.Repository.PostElasticSearchRepository;
import com.example.exposeit.Post.Repository.PostRepository;
import com.example.exposeit.Post.Service.PostService;
import com.example.exposeit.User.Entity.Role;
import com.example.exposeit.User.Entity.User;
import com.example.exposeit.User.Repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.elasticsearch.core.ElasticsearchOperations;
import org.springframework.data.elasticsearch.core.SearchHit;
import org.springframework.data.elasticsearch.core.SearchHits;
import org.springframework.data.elasticsearch.core.query.Query;
import org.springframework.data.redis.core.StringRedisTemplate;

import java.time.Instant;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PostServiceTest {

    @Mock
    private PostRepository postRepository;

    @Mock
    private PostElasticSearchRepository esRepository;

    @Mock
    private ElasticsearchOperations elasticsearchOperations;

    @Mock
    private StringRedisTemplate redisTemplate;

    @Mock
    private UserRepository userRepository;

    @Mock
    private LikeRepository likeRepository;

    @Mock
    private ApplicationEventPublisher eventPublisher;

    @InjectMocks
    private PostService postService;

    private User user;

    @BeforeEach
    void setUp() {
        user = User.builder()
                .id(UUID.randomUUID())
                .userName("postauthor")
                .email("author@example.com")
                .role(Role.USER)
                .build();
    }

    @Test
    void createPost_SavesToPostgresAndPublishesEvent() {
        when(userRepository.findByUserNameIgnoreCase("postauthor")).thenReturn(Optional.of(user));

        Post savedPost = Post.builder()
                .id(UUID.randomUUID())
                .title("Pothole on Main St")
                .description("Dangerous road hazard")
                .latitude(37.7749)
                .longitude(-122.4194)
                .categories(Set.of(PostCategory.INFRASTRUCTURE))
                .mediaFiles(List.of("https://example.com/img.jpg"))
                .author(user)
                .likes(0)
                .commentCount(5)
                .createdAt(Instant.now())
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
        assertFalse(response.isLikedByMe());

        verify(postRepository, times(1)).saveAndFlush(any(Post.class));
        verify(eventPublisher, times(1)).publishEvent(any(com.example.exposeit.Post.Event.PostCreatedEvent.class));
    }

    @Test
    void getGlobalTrending_HydratesFromPostgresAndSetsLikedByMe() {
        UUID postId = UUID.randomUUID();
        PostDocument doc = PostDocument.builder()
                .id(postId)
                .title("Trending Issue")
                .build();

        when(esRepository.findAll(any(PageRequest.class)))
                .thenReturn(new PageImpl<>(List.of(doc)));

        Post postEntity = Post.builder()
                .id(postId)
                .title("Trending Issue Postgres")
                .description("Accurate desc")
                .likes(10)
                .commentCount(3)
                .author(user)
                .categories(Set.of(PostCategory.INFRASTRUCTURE))
                .createdAt(Instant.now())
                .build();

        when(postRepository.findAllByIdWithAuthor(List.of(postId))).thenReturn(List.of(postEntity));
        when(userRepository.findByUserNameIgnoreCase("postauthor")).thenReturn(Optional.of(user));
        when(likeRepository.findLikedPostIdsByUserIdAndPostIds(eq(user.getId()), eq(List.of(postId))))
                .thenReturn(List.of(postId));

        PagedResponse<PostResponse> results = postService.getGlobalTrending(0, 10, "postauthor");

        assertEquals(1, results.content().size());
        assertEquals("Trending Issue Postgres", results.content().get(0).getTitle());
        assertEquals(10, results.content().get(0).getLikes());
        assertEquals(3, results.content().get(0).getCommentCount());
        assertTrue(results.content().get(0).isLikedByMe());
    }

    @Test
    void searchPosts_EscapesAndHydratesCorrectly() {
        UUID postId = UUID.randomUUID();
        SearchHits<PostDocument> searchHits = mock(SearchHits.class);
        SearchHit<PostDocument> searchHit = mock(SearchHit.class);
        PostDocument doc = PostDocument.builder().id(postId).build();

        when(searchHit.getContent()).thenReturn(doc);
        doReturn(List.of(searchHit)).when(searchHits).getSearchHits();
        when(searchHits.getTotalHits()).thenReturn(1L);
        when(elasticsearchOperations.search(any(Query.class), eq(PostDocument.class))).thenReturn(searchHits);

        Post postEntity = Post.builder()
                .id(postId)
                .title("Special \"search\" test")
                .likes(5)
                .commentCount(1)
                .author(user)
                .categories(Set.of())
                .createdAt(Instant.now())
                .build();

        when(postRepository.findAllByIdWithAuthor(List.of(postId))).thenReturn(List.of(postEntity));

        PagedResponse<PostResponse> results = postService.getPostByKeyword("a\"b\\c", 0, 10, null);

        assertEquals(1, results.content().size());
        assertEquals("Special \"search\" test", results.content().get(0).getTitle());
        assertFalse(results.content().get(0).isLikedByMe());
    }

    @Test
    void getPostsByCategories_EmptyOrNullCategories_ReturnsEmptyList() {
        PagedResponse<PostResponse> resultNull = postService.getPostByCategory(null, 0, 10, null);
        assertTrue(resultNull.content().isEmpty());

        PagedResponse<PostResponse> resultEmpty = postService.getPostByCategory(Collections.emptySet(), 0, 10, null);
        assertTrue(resultEmpty.content().isEmpty());
    }

    @Test
    void getPostById_Found_ReturnsPostResponse() {
        UUID postId = UUID.randomUUID();
        Post post = Post.builder()
                .id(postId)
                .title("Single Post")
                .description("Single Post Desc")
                .author(user)
                .likes(2)
                .commentCount(1)
                .createdAt(Instant.now())
                .build();

        when(postRepository.findByIdWithAuthor(postId)).thenReturn(Optional.of(post));
        when(userRepository.findByUserNameIgnoreCase("postauthor")).thenReturn(Optional.of(user));
        when(likeRepository.findByPostIdAndUserId(postId, user.getId())).thenReturn(Optional.empty());

        PostResponse response = postService.getPostById(postId, "postauthor");
        assertNotNull(response);
        assertEquals("Single Post", response.getTitle());
        assertFalse(response.isLikedByMe());
    }

    @Test
    void deletePost_Author_DeletesSuccessfully() {
        UUID postId = UUID.randomUUID();
        Post post = Post.builder()
                .id(postId)
                .title("To Delete")
                .author(user)
                .build();

        when(postRepository.findByIdWithAuthor(postId)).thenReturn(Optional.of(post));

        assertDoesNotThrow(() -> postService.deletePost(postId, "postauthor"));
        verify(postRepository).delete(post);
        verify(esRepository).deleteById(postId);
        verify(redisTemplate).delete("post:" + postId + ":likeCount");
    }

    @Test
    void deletePost_NonAuthor_ThrowsAccessDenied() {
        UUID postId = UUID.randomUUID();
        Post post = Post.builder()
                .id(postId)
                .title("To Delete")
                .author(user)
                .build();

        when(postRepository.findByIdWithAuthor(postId)).thenReturn(Optional.of(post));

        assertThrows(org.springframework.security.access.AccessDeniedException.class,
                () -> postService.deletePost(postId, "otheruser"));
    }
}
