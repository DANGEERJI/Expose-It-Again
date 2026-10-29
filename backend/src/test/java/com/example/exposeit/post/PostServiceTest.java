package com.example.exposeit.post;

import com.example.exposeit.Global.DTO.PagedResponse;
import com.example.exposeit.Global.Exception.BadRequestException;
import com.example.exposeit.Like.Repository.LikeRepository;
import com.example.exposeit.Post.DTO.PostCreateRequest;
import com.example.exposeit.Post.DTO.PostResponse;
import com.example.exposeit.Post.Entity.IndianState;
import com.example.exposeit.Post.Entity.Post;
import com.example.exposeit.Post.Entity.PostCategory;
import com.example.exposeit.Post.Entity.PostDocument;
import com.example.exposeit.Post.Repository.PostElasticSearchRepository;
import com.example.exposeit.Post.Repository.PostRepository;
import com.example.exposeit.Post.Service.PostService;
import com.example.exposeit.Post.Service.StateResolverService;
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

    @Mock
    private StateResolverService stateResolverService;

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
        when(stateResolverService.resolve(30.7333, 76.7794)).thenReturn(Optional.of(IndianState.IN_PB));

        Post savedPost = Post.builder()
                .id(UUID.randomUUID())
                .title("Pothole on Main St")
                .description("Dangerous road hazard")
                .latitude(30.7333)
                .longitude(76.7794)
                .state("IN-PB")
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
        request.setLatitude(30.7333);
        request.setLongitude(76.7794);
        request.setCategories(Set.of(PostCategory.INFRASTRUCTURE));
        request.setMediaFiles(List.of("https://example.com/img.jpg"));

        PostResponse response = postService.createPost(request, "postauthor");

        assertNotNull(response);
        assertEquals("Pothole on Main St", response.getTitle());
        assertEquals("postauthor", response.getAuthorName());
        assertEquals("IN-PB", response.getState());
        assertEquals("Punjab", response.getStateName());
        assertEquals(0, response.getLikes());
        assertEquals(5, response.getCommentCount());
        assertFalse(response.isLikedByMe());

        verify(postRepository, times(1)).saveAndFlush(any(Post.class));
        verify(eventPublisher, times(1)).publishEvent(any(com.example.exposeit.Post.Event.PostCreatedEvent.class));
    }

    @Test
    void createPost_LocationOutsideIndia_ThrowsBadRequest() {
        when(userRepository.findByUserNameIgnoreCase("postauthor")).thenReturn(Optional.of(user));
        when(stateResolverService.resolve(51.5074, -0.1278)).thenReturn(Optional.empty());

        PostCreateRequest request = new PostCreateRequest();
        request.setTitle("London pothole");
        request.setDescription("Outside India");
        request.setLatitude(51.5074);
        request.setLongitude(-0.1278);

        BadRequestException ex = assertThrows(BadRequestException.class, () ->
                postService.createPost(request, "postauthor")
        );
        assertEquals("Location must be within India", ex.getMessage());
        assertNotNull(ex.getErrors());
        assertTrue(ex.getErrors().containsKey("latitude"));
    }

    @Test
    void getGlobalTrending_HydratesFromPostgresAndSetsLikedByMe() {
        UUID postId = UUID.randomUUID();
        PostDocument doc = PostDocument.builder()
                .id(postId)
                .title("Trending Issue")
                .build();

        SearchHits<PostDocument> searchHits = mock(SearchHits.class);
        SearchHit<PostDocument> searchHit = mock(SearchHit.class);
        when(searchHit.getContent()).thenReturn(doc);
        doReturn(List.of(searchHit)).when(searchHits).getSearchHits();
        when(searchHits.getTotalHits()).thenReturn(1L);
        when(elasticsearchOperations.search(any(Query.class), eq(PostDocument.class))).thenReturn(searchHits);

        Post postEntity = Post.builder()
                .id(postId)
                .title("Trending Issue Postgres")
                .description("Accurate desc")
                .likes(10)
                .commentCount(3)
                .state("IN-PB")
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
        assertEquals("IN-PB", results.content().get(0).getState());
        assertEquals("Punjab", results.content().get(0).getStateName());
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
    void getPosts_ValidationRules() {
        // page < 0
        assertThrows(BadRequestException.class, () ->
                postService.getPosts(null, null, null, null, null, null, null, -1, 10, null));

        // size < 1 or > 50
        assertThrows(BadRequestException.class, () ->
                postService.getPosts(null, null, null, null, null, null, null, 0, 0, null));
        assertThrows(BadRequestException.class, () ->
                postService.getPosts(null, null, null, null, null, null, null, 0, 51, null));

        // pagination window > 10000
        assertThrows(BadRequestException.class, () ->
                postService.getPosts(null, null, null, null, null, null, null, 500, 25, null));

        // q > 100 chars
        String longQ = "a".repeat(101);
        assertThrows(BadRequestException.class, () ->
                postService.getPosts(longQ, null, null, null, null, null, null, 0, 10, null));

        // unknown category
        assertThrows(BadRequestException.class, () ->
                postService.getPosts(null, List.of("UNKNOWN_CAT"), null, null, null, null, null, 0, 10, null));

        // unknown state code
        assertThrows(BadRequestException.class, () ->
                postService.getPosts(null, null, "IN-XX", null, null, null, null, 0, 10, null));

        // lat without lon
        assertThrows(BadRequestException.class, () ->
                postService.getPosts(null, null, null, 30.0, null, null, null, 0, 10, null));

        // lon without lat
        assertThrows(BadRequestException.class, () ->
                postService.getPosts(null, null, null, null, 76.0, null, null, 0, 10, null));

        // sort=relevance without q
        assertThrows(BadRequestException.class, () ->
                postService.getPosts(null, null, null, null, null, null, "relevance", 0, 10, null));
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
        verify(redisTemplate).delete("post:likes:" + postId);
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
