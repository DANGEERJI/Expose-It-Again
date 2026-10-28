package com.example.exposeit.Post.Service;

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
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.elasticsearch.client.elc.NativeQuery;
import org.springframework.data.elasticsearch.core.ElasticsearchOperations;
import org.springframework.data.elasticsearch.core.SearchHits;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PostService {
    private final PostRepository postRepository;
    private final PostElasticSearchRepository esRepository;
    private final ElasticsearchOperations elasticsearchOperations;
    private final UserRepository userRepository;
    private final LikeRepository likeRepository;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional
    public PostResponse createPost(PostCreateRequest request, String username) {
        User author = userRepository.findByUserName(username)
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

    public List<PostResponse> getGlobalTrending(int page, int size, String currentUsername) {
        PageRequest pageRequest = PageRequest.of(page, size, Sort.by(
                Sort.Order.desc("likes"),
                Sort.Order.desc("createdAtEpoch")
        ));
        List<UUID> orderedIds = esRepository.findAll(pageRequest).getContent().stream()
                .map(PostDocument::getId)
                .filter(Objects::nonNull)
                .toList();
        return hydratePosts(orderedIds, currentUsername);
    }

    public List<PostResponse> getNearby(double lat, double lon, double radiusKm, int page, int size, String currentUsername) {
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

        return hydratePosts(orderedIds, currentUsername);
    }

    public List<PostResponse> getPostByCategory(Set<String> categories, int page, int size, String currentUsername) {
        if (categories == null || categories.isEmpty()) {
            return Collections.emptyList();
        }
        PageRequest pageRequest = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAtEpoch"));
        List<UUID> orderedIds = esRepository.findByCategoriesIn(categories, pageRequest).stream()
                .map(PostDocument::getId)
                .filter(Objects::nonNull)
                .toList();
        return hydratePosts(orderedIds, currentUsername);
    }

    public List<PostResponse> getPostByKeyword(String keyword, int page, int size, String currentUsername) {
        if (keyword == null || keyword.isBlank()) {
            return Collections.emptyList();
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

        return hydratePosts(orderedIds, currentUsername);
    }

    private List<PostResponse> hydratePosts(List<UUID> orderedIds, String currentUsername) {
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

    private UUID getUserId(String username) {
        if (username == null || username.isBlank()) {
            return null;
        }
        return userRepository.findByUserNameIgnoreCase(username)
                .map(User::getId)
                .orElse(null);
    }

    private PostResponse mapPostToResponse(Post post, boolean likedByMe) {
        List<String> mediaList = Collections.emptyList();
        try {
            if (post.getMediaFiles() != null) {
                mediaList = new ArrayList<>(post.getMediaFiles());
            }
        } catch (Exception ignored) {}

        Set<PostCategory> categories = Collections.emptySet();
        try {
            if (post.getCategories() != null) {
                categories = new HashSet<>(post.getCategories());
            }
        } catch (Exception ignored) {}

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
