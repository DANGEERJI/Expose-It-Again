package com.example.exposeit.Post.Service;

import co.elastic.clients.elasticsearch._types.FieldValue;
import co.elastic.clients.elasticsearch._types.query_dsl.Query;
import co.elastic.clients.elasticsearch._types.query_dsl.TermsQueryField;
import com.example.exposeit.Global.DTO.PagedResponse;
import com.example.exposeit.Global.Exception.BadRequestException;
import com.example.exposeit.Like.Exception.PostNotFoundException;
import com.example.exposeit.Like.Repository.LikeRepository;
import com.example.exposeit.Post.DTO.PostCreateRequest;
import com.example.exposeit.Post.DTO.PostResponse;
import com.example.exposeit.Post.Entity.IndianState;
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
    private final StateResolverService stateResolverService;

    @Transactional
    public PostResponse createPost(PostCreateRequest request, String username) {
        User author = userRepository.findByUserNameIgnoreCase(username)
                .orElseThrow(() -> new UsernameNotFoundException("User not found!"));

        IndianState state = stateResolverService.resolve(request.getLatitude(), request.getLongitude())
                .orElseThrow(() -> new BadRequestException(
                        "Location must be within India",
                        Map.of("latitude", "Location must be within India")
                ));

        Post post = Post.builder()
                .title(request.getTitle())
                .description(request.getDescription())
                .latitude(request.getLatitude())
                .longitude(request.getLongitude())
                .state(state.getCode())
                .mediaFiles(request.getMediaFiles())
                .categories(request.getCategories())
                .author(author)
                .likes(0)
                .build();

        Post savedPost = postRepository.saveAndFlush(post);

        eventPublisher.publishEvent(new PostCreatedEvent(savedPost.getId()));
        return mapPostToResponse(savedPost, false);
    }

    public PagedResponse<PostResponse> getPosts(
            String q,
            List<String> categories,
            String state,
            Double lat,
            Double lon,
            Double radiusKm,
            String sort,
            int page,
            int size,
            String currentUsername
    ) {
        if (page < 0) {
            throw new BadRequestException("page must be greater than or equal to 0");
        }
        if (size < 1 || size > 50) {
            throw new BadRequestException("size must be between 1 and 50");
        }
        if ((long) (page + 1) * size > 10000) {
            throw new BadRequestException("Pagination window (page + 1) * size cannot exceed 10,000");
        }

        final String trimmedQ = (q != null) ? q.trim() : null;
        if (trimmedQ != null && trimmedQ.length() > 100) {
            throw new BadRequestException("Search query 'q' cannot exceed 100 characters");
        }
        final boolean hasQ = (trimmedQ != null && !trimmedQ.isBlank());

        // Validate categories
        final Set<String> categoryNames = new LinkedHashSet<>();
        if (categories != null && !categories.isEmpty()) {
            for (String catItem : categories) {
                if (catItem == null || catItem.isBlank()) continue;
                String[] parts = catItem.split(",");
                for (String part : parts) {
                    String trimmedPart = part.trim();
                    if (trimmedPart.isEmpty()) continue;
                    try {
                        PostCategory pc = PostCategory.valueOf(trimmedPart.toUpperCase());
                        categoryNames.add(pc.name());
                    } catch (IllegalArgumentException e) {
                        throw new BadRequestException("Unknown category: " + trimmedPart);
                    }
                }
            }
        }

        // Validate state
        final IndianState indianState;
        if (state != null && !state.isBlank()) {
            indianState = IndianState.fromCode(state.trim());
        } else {
            indianState = null;
        }

        // Validate lat, lon, radiusKm
        if ((lat != null && lon == null) || (lat == null && lon != null)) {
            throw new BadRequestException("lat and lon must both be provided or neither");
        }
        if (lat != null) {
            if (lat < -90.0 || lat > 90.0) {
                throw new BadRequestException("lat must be between -90 and 90");
            }
            if (lon < -180.0 || lon > 180.0) {
                throw new BadRequestException("lon must be between -180 and 180");
            }
            if (radiusKm == null) {
                radiusKm = 10.0;
            } else if (radiusKm < 0.1 || radiusKm > 100.0) {
                throw new BadRequestException("radiusKm must be between 0.1 and 100");
            }
        }

        // Validate sort
        final String effectiveSort;
        if (sort == null || sort.isBlank()) {
            effectiveSort = hasQ ? "relevance" : "latest";
        } else {
            effectiveSort = sort.trim().toLowerCase();
        }

        if (!Set.of("latest", "top", "relevance").contains(effectiveSort)) {
            throw new BadRequestException("Invalid sort: " + sort + ". Allowed values: latest, top, relevance");
        }
        if ("relevance".equals(effectiveSort) && !hasQ) {
            throw new BadRequestException("sort=relevance is only allowed when search query 'q' is provided");
        }

        // Build ES bool query
        final Double effectiveRadiusKm = radiusKm;
        Query esQuery = Query.of(qb -> qb.bool(b -> {
            if (hasQ) {
                b.must(m -> m.multiMatch(mm -> mm
                        .query(trimmedQ)
                        .fields("title^3", "description")
                        .fuzziness("AUTO")
                ));
            }
            if (!categoryNames.isEmpty()) {
                List<FieldValue> categoryFieldValues = categoryNames.stream()
                        .map(FieldValue::of)
                        .toList();
                b.filter(f -> f.terms(t -> t
                        .field("categories")
                        .terms(TermsQueryField.of(tqf -> tqf.value(categoryFieldValues)))
                ));
            }
            if (indianState != null) {
                b.filter(f -> f.term(t -> t
                        .field("state")
                        .value(indianState.getCode())
                ));
            }
            if (lat != null && lon != null) {
                b.filter(f -> f.geoDistance(g -> g
                        .field("location")
                        .distance(effectiveRadiusKm + "km")
                        .location(l -> l.latlon(ll -> ll.lat(lat).lon(lon)))
                ));
            }
            return b;
        }));

        // Determine ES sort
        Sort pageSort;
        if ("relevance".equals(effectiveSort)) {
            pageSort = Sort.by(Sort.Order.desc("_score"), Sort.Order.desc("createdAtEpoch"));
        } else if ("top".equals(effectiveSort)) {
            pageSort = Sort.by(Sort.Order.desc("likes"), Sort.Order.desc("createdAtEpoch"));
        } else {
            pageSort = Sort.by(Sort.Order.desc("createdAtEpoch"));
        }

        PageRequest pageRequest = PageRequest.of(page, size, pageSort);
        NativeQuery nativeQuery = NativeQuery.builder()
                .withQuery(esQuery)
                .withPageable(pageRequest)
                .build();

        SearchHits<PostDocument> hits = elasticsearchOperations.search(nativeQuery, PostDocument.class);
        List<UUID> orderedIds = hits.getSearchHits().stream()
                .map(hit -> hit.getContent().getId())
                .filter(Objects::nonNull)
                .toList();

        List<PostResponse> content = hydratePosts(orderedIds, currentUsername);
        return PagedResponse.of(content, page, size, hits.getTotalHits());
    }

    public PagedResponse<PostResponse> getGlobalTrending(int page, int size, String currentUsername) {
        return getPosts(null, null, null, null, null, null, "top", page, size, currentUsername);
    }

    public PagedResponse<PostResponse> getLatest(int page, int size, String currentUsername) {
        return getPosts(null, null, null, null, null, null, "latest", page, size, currentUsername);
    }

    public PagedResponse<PostResponse> getNearby(double lat, double lon, double radiusKm, int page, int size, String currentUsername) {
        return getPosts(null, null, null, lat, lon, radiusKm, "latest", page, size, currentUsername);
    }

    public PagedResponse<PostResponse> getPostByCategory(Set<String> categories, int page, int size, String currentUsername) {
        List<String> categoryList = (categories != null) ? new ArrayList<>(categories) : null;
        return getPosts(null, categoryList, null, null, null, null, "latest", page, size, currentUsername);
    }

    public PagedResponse<PostResponse> getPostByKeyword(String keyword, int page, int size, String currentUsername) {
        return getPosts(keyword, null, null, null, null, null, "relevance", page, size, currentUsername);
    }

    public PostResponse getPostById(UUID postId, String currentUsername) {
        Post post = postRepository.findByIdWithAuthor(postId)
                .orElseThrow(() -> new PostNotFoundException("Post not found with ID: " + postId));

        UUID userId = getUserId(currentUsername);
        boolean likedByMe = false;
        if (userId != null) {
            likedByMe = likeRepository.findByPostIdAndUserId(postId, userId).isPresent();
        }

        return mapPostToResponse(post, likedByMe);
    }

    @Transactional
    public void deletePost(UUID postId, String currentUsername) {
        Post post = postRepository.findByIdWithAuthor(postId)
                .orElseThrow(() -> new PostNotFoundException("Post not found with ID: " + postId));

        if (!post.getAuthor().getUsername().equalsIgnoreCase(currentUsername)) {
            throw new AccessDeniedException("You are not allowed to delete this post");
        }

        postRepository.delete(post);
        postRepository.flush();

        try {
            esRepository.deleteById(postId);
        } catch (Exception e) {
            log.error("Failed to delete post {} from Elasticsearch: {}", postId, e.getMessage());
        }

        try {
            redisTemplate.delete("post:likes:" + postId);
        } catch (Exception e) {
            log.error("Failed to delete like counter for post {} from Redis: {}", postId, e.getMessage());
        }
    }

    public List<PostResponse> hydratePosts(List<UUID> orderedIds, String currentUsername) {
        if (orderedIds == null || orderedIds.isEmpty()) {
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

        String stateCode = post.getState();
        String stateName = null;
        if (stateCode != null) {
            stateName = IndianState.findByCode(stateCode)
                    .map(IndianState::getName)
                    .orElse(null);
        }

        return PostResponse.builder()
                .id(post.getId().toString())
                .title(post.getTitle())
                .description(post.getDescription())
                .latitude(post.getLatitude())
                .longitude(post.getLongitude())
                .state(stateCode)
                .stateName(stateName)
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
