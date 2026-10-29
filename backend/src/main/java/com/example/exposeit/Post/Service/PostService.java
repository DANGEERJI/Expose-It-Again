package com.example.exposeit.Post.Service;

import com.example.exposeit.Global.DTO.PagedResponse;
import com.example.exposeit.Like.Exception.PostNotFoundException;
import com.example.exposeit.Like.Repository.LikeRepository;
import com.example.exposeit.Post.DTO.PostCreateRequest;
import com.example.exposeit.Post.DTO.PostResponse;
import com.example.exposeit.Post.Entity.Post;
import com.example.exposeit.Post.Entity.PostCategory;
import com.example.exposeit.Post.Entity.PostDocument;
import com.example.exposeit.Post.Event.PostCreatedEvent;
import com.example.exposeit.Post.Repository.PostElasticSearchRepository;
import com.example.exposeit.Post.Repository.PostRepository;
import com.example.exposeit.User.Entity.User;
import com.example.exposeit.User.Repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.elasticsearch.client.elc.NativeQuery;
import org.springframework.data.elasticsearch.core.ElasticsearchOperations;
import org.springframework.data.elasticsearch.core.SearchHits;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PostService {
    private final PostRepository postRepository;
    private final PostElasticSearchRepository esRepository;
    private final ElasticsearchOperations elasticsearchOperations;
    private final StringRedisTemplate redisTemplate;
    private final UserRepository userRepository;
    private final LikeRepository likeRepository;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional
    public PostResponse createPost(PostCreateRequest request, String username) {
        User author = userRepository.findByUserNameIgnoreCase(username)
                .orElseThrow(() -> new UsernameNotFoundException("User not found!"));

        Post post = Post.builder()
                .title(request.getTitle())
                .description(request.getDescription())
                .latitude(request.getLatitude())
                .longitude(request.getLongitude())
                .mediaFiles(request.getMediaFiles())
                .categories(request.getCategories())
                .author(author)
                .likes(0)
                .build();

        Post savedPost = postRepository.saveAndFlush(post);

        eventPublisher.publishEvent(new PostCreatedEvent(savedPost.getId()));
        return mapPostToResponse(savedPost, false);
    }

    public PagedResponse<PostResponse> getGlobalTrending(int page, int size, String currentUsername) {
        PageRequest pageRequest = PageRequest.of(page, size, Sort.by(
                Sort.Order.desc("likes"),
                Sort.Order.desc("createdAtEpoch")
        ));
        Page<PostDocument> pageResult = esRepository.findAll(pageRequest);
        List<UUID> orderedIds = pageResult.getContent().stream()
                .map(PostDocument::getId)
                .filter(Objects::nonNull)
                .toList();
        List<PostResponse> content = hydratePosts(orderedIds, currentUsername);
        return PagedResponse.of(content, pageResult);
    }

    public PagedResponse<PostResponse> getLatest(int page, int size, String currentUsername) {
        PageRequest pageRequest = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAtEpoch"));
        Page<PostDocument> pageResult = esRepository.findAll(pageRequest);
        List<UUID> orderedIds = pageResult.getContent().stream()
                .map(PostDocument::getId)
                .filter(Objects::nonNull)
                .toList();
        List<PostResponse> content = hydratePosts(orderedIds, currentUsername);
        return PagedResponse.of(content, pageResult);
    }

    public PagedResponse<PostResponse> getNearby(double lat, double lon, double radiusKm, int page, int size, String currentUsername) {
        PageRequest pageRequest = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAtEpoch"));

        NativeQuery query = NativeQuery.builder()
                .withQuery(q -> q.geoDistance(g -> g
                        .field("location")
                        .distance(radiusKm + "km")
                        .location(l -> l.latlon(ll -> ll.lat(lat).lon(lon)))
                ))
                .withPageable(pageRequest)
                .build();

        SearchHits<PostDocument> hits = elasticsearchOperations.search(query, PostDocument.class);
        List<UUID> orderedIds = hits.getSearchHits().stream()
                .map(hit -> hit.getContent().getId())
                .filter(Objects::nonNull)
                .toList();

        List<PostResponse> content = hydratePosts(orderedIds, currentUsername);
        long totalHits = hits.getTotalHits();
        return PagedResponse.of(content, page, size, totalHits);
    }

    public PagedResponse<PostResponse> getPostByCategory(Set<String> categories, int page, int size, String currentUsername) {
        if (categories == null || categories.isEmpty()) {
            return PagedResponse.of(Collections.emptyList(), page, size, 0);
        }
        PageRequest pageRequest = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAtEpoch"));
        Page<PostDocument> pageResult = esRepository.findByCategoriesIn(categories, pageRequest);
        List<UUID> orderedIds = pageResult.getContent().stream()
                .map(PostDocument::getId)
                .filter(Objects::nonNull)
                .toList();
        List<PostResponse> content = hydratePosts(orderedIds, currentUsername);
        return PagedResponse.of(content, pageResult);
    }

    public PagedResponse<PostResponse> getPostByKeyword(String keyword, int page, int size, String currentUsername) {
        if (keyword == null || keyword.isBlank()) {
            return PagedResponse.of(Collections.emptyList(), page, size, 0);
        }
        PageRequest pageRequest = PageRequest.of(page, size);
        NativeQuery query = NativeQuery.builder()
                .withQuery(q -> q.multiMatch(m -> m
                        .query(keyword)
                        .fields("title^3", "description")
                        .fuzziness("AUTO")
                ))
                .withPageable(pageRequest)
                .build();

        SearchHits<PostDocument> hits = elasticsearchOperations.search(query, PostDocument.class);
        List<UUID> orderedIds = hits.getSearchHits().stream()
                .map(hit -> hit.getContent().getId())
                .filter(Objects::nonNull)
                .toList();

        List<PostResponse> content = hydratePosts(orderedIds, currentUsername);
        long totalHits = hits.getTotalHits();
        return PagedResponse.of(content, page, size, totalHits);
    }

    public PostResponse getPostById(UUID id, String currentUsername) {
        Post post = postRepository.findByIdWithAuthor(id)
                .orElseThrow(() -> new PostNotFoundException("Post not found with ID: " + id));

        boolean likedByMe = false;
        UUID userId = getUserId(currentUsername);
        if (userId != null) {
            likedByMe = likeRepository.findByPostIdAndUserId(id, userId).isPresent();
        }
        return mapPostToResponse(post, likedByMe);
    }

    @Transactional
    public void deletePost(UUID id, String username) {
        Post post = postRepository.findByIdWithAuthor(id)
                .orElseThrow(() -> new PostNotFoundException("Post not found with ID: " + id));

        if (post.getAuthor() == null || !post.getAuthor().getUsername().equalsIgnoreCase(username)) {
            throw new AccessDeniedException("You are not authorized to delete this post");
        }

        // Delete from Postgres (collections, likes, comments cascade on delete)
        postRepository.delete(post);
        postRepository.flush();

        // Resilient cleanup in Elasticsearch and Redis (failures logged, do not roll back)
        try {
            esRepository.deleteById(id);
        } catch (Exception ex) {
            log.warn("Failed to delete post {} from Elasticsearch: {}", id, ex.getMessage());
        }

        try {
            redisTemplate.delete("post:" + id + ":likeCount");
        } catch (Exception ex) {
            log.warn("Failed to delete post {} like count from Redis: {}", id, ex.getMessage());
        }
    }

    public List<PostResponse> hydratePosts(List<UUID> orderedIds, String currentUsername) {
        if (orderedIds.isEmpty()) {
            return Collections.emptyList();
        }

        List<Post> posts = postRepository.findAllByIdWithAuthor(orderedIds);
        Map<UUID, Post> postMap = posts.stream().collect(Collectors.toMap(Post::getId, Function.identity()));

        Set<UUID> likedPostIds = Collections.emptySet();
        UUID userId = getUserId(currentUsername);
        if (userId != null) {
            likedPostIds = new HashSet<>(likeRepository.findLikedPostIdsByUserIdAndPostIds(userId, orderedIds));
        }

        List<PostResponse> result = new ArrayList<>();
        for (UUID id : orderedIds) {
            Post post = postMap.get(id);
            if (post != null) {
                boolean likedByMe = likedPostIds.contains(id);
                result.add(mapPostToResponse(post, likedByMe));
            }
        }
        return result;
    }

    public UUID getUserId(String username) {
        if (username == null || username.isBlank()) {
            return null;
        }
        return userRepository.findByUserNameIgnoreCase(username)
                .map(User::getId)
                .orElse(null);
    }

    public PostResponse mapPostToResponse(Post post, boolean likedByMe) {
        List<String> mediaList = post.getMediaFiles() != null
                ? new ArrayList<>(post.getMediaFiles())
                : Collections.emptyList();

        Set<PostCategory> categories = post.getCategories() != null
                ? new HashSet<>(post.getCategories())
                : Collections.emptySet();

        return PostResponse.builder()
                .id(post.getId().toString())
                .title(post.getTitle())
                .description(post.getDescription())
                .latitude(post.getLatitude())
                .longitude(post.getLongitude())
                .mediaFiles(mediaList)
                .categories(categories)
                .authorName(post.getAuthor() != null ? post.getAuthor().getUsername() : null)
                .createdAt(post.getCreatedAt())
                .likes(post.getLikes() != null ? post.getLikes() : 0)
                .commentCount(post.getCommentCount())
                .likedByMe(likedByMe)
                .build();
    }
}
