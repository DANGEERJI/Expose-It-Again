package com.example.exposeit.Post.Controller;

import com.example.exposeit.Comment.Exception.RateLimitExceededException;
import com.example.exposeit.Global.DTO.PagedResponse;
import com.example.exposeit.Global.Exception.BadRequestException;
import com.example.exposeit.Global.RateLimit.RateLimiter;
import com.example.exposeit.Post.DTO.PostCreateRequest;
import com.example.exposeit.Post.DTO.PostResponse;
import com.example.exposeit.Post.Entity.PostCategory;
import com.example.exposeit.Post.Service.PostService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.time.Duration;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Validated
@RestController
@RequestMapping("/api/posts")
@RequiredArgsConstructor
public class PostController {
    private final PostService postService;
    private final RateLimiter rateLimiter;

    private void validatePagination(int page, int size) {
        if (page < 0) {
            throw new BadRequestException("page must be greater than or equal to 0");
        }
        if (size < 1 || size > 50) {
            throw new BadRequestException("size must be between 1 and 50");
        }
        if ((long) (page + 1) * size > 10000) {
            throw new BadRequestException("Pagination window (page + 1) * size cannot exceed 10,000");
        }
    }

    @PostMapping
    public ResponseEntity<PostResponse> createPost(@Valid @RequestBody PostCreateRequest postRequest, Principal principal) {
        String username = principal.getName();
        RateLimiter.RateLimitResult limit = rateLimiter.checkLimit("ratelimit:post:create:" + username, 5, Duration.ofMinutes(1));
        if (!limit.allowed()) {
            throw new RateLimitExceededException("Too many post creations. Please try again later.", limit.retryAfterSeconds());
        }

        PostResponse createdPost = postService.createPost(postRequest, username);
        return ResponseEntity.status(HttpStatus.CREATED).body(createdPost);
    }

    /**
     * Unified feed endpoint with combinable filters.
     */
    @GetMapping
    public ResponseEntity<PagedResponse<PostResponse>> getPosts(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) List<String> categories,
            @RequestParam(required = false) String state,
            @RequestParam(required = false) Double lat,
            @RequestParam(required = false) Double lon,
            @RequestParam(required = false) Double radiusKm,
            @RequestParam(required = false) String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            Principal principal
    ) {
        validatePagination(page, size);
        String currentUsername = principal != null ? principal.getName() : null;
        return ResponseEntity.ok(postService.getPosts(q, categories, state, lat, lon, radiusKm, sort, page, size, currentUsername));
    }

    /**
     * @deprecated Kept for backward compatibility. Use GET /api/posts?sort=top instead.
     */
    @Deprecated
    @GetMapping("/trending")
    public ResponseEntity<PagedResponse<PostResponse>> getGlobalTrending(
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "page must be greater than or equal to 0") int page,
            @RequestParam(defaultValue = "20") @Min(value = 1, message = "size must be at least 1") @Max(value = 50, message = "size must be at most 50") int size,
            Principal principal
    ) {
        validatePagination(page, size);
        String currentUsername = principal != null ? principal.getName() : null;
        return ResponseEntity.ok(postService.getGlobalTrending(page, size, currentUsername));
    }

    /**
     * @deprecated Kept for backward compatibility. Use GET /api/posts?sort=latest instead.
     */
    @Deprecated
    @GetMapping("/latest")
    public ResponseEntity<PagedResponse<PostResponse>> getLatest(
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "page must be greater than or equal to 0") int page,
            @RequestParam(defaultValue = "20") @Min(value = 1, message = "size must be at least 1") @Max(value = 50, message = "size must be at most 50") int size,
            Principal principal
    ) {
        validatePagination(page, size);
        String currentUsername = principal != null ? principal.getName() : null;
        return ResponseEntity.ok(postService.getLatest(page, size, currentUsername));
    }

    /**
     * @deprecated Kept for backward compatibility. Use GET /api/posts?lat=..&lon=..&radiusKm=.. instead.
     */
    @Deprecated
    @GetMapping({"/nearby", "/nearby/trending"})
    public ResponseEntity<PagedResponse<PostResponse>> getNearbyTrending(
            @RequestParam @DecimalMin(value = "-90.0", message = "lat must be between -90 and 90") @DecimalMax(value = "90.0", message = "lat must be between -90 and 90") double lat,
            @RequestParam @DecimalMin(value = "-180.0", message = "lon must be between -180 and 180") @DecimalMax(value = "180.0", message = "lon must be between -180 and 180") double lon,
            @RequestParam(defaultValue = "10.0") @DecimalMin(value = "0.1", message = "radiusKm must be greater than 0") @DecimalMax(value = "100.0", message = "radiusKm cannot exceed 100") double radiusKm,
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "page must be greater than or equal to 0") int page,
            @RequestParam(defaultValue = "20") @Min(value = 1, message = "size must be at least 1") @Max(value = 50, message = "size must be at most 50") int size,
            Principal principal
    ) {
        validatePagination(page, size);
        String currentUsername = principal != null ? principal.getName() : null;
        return ResponseEntity.ok(postService.getNearby(lat, lon, radiusKm, page, size, currentUsername));
    }

    /**
     * @deprecated Kept for backward compatibility. Use GET /api/posts?categories=.. instead.
     */
    @Deprecated
    @GetMapping("/filter")
    public ResponseEntity<PagedResponse<PostResponse>> getByCategory(
            @RequestParam @NotEmpty(message = "categories cannot be empty") Set<PostCategory> categories,
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "page must be greater than or equal to 0") int page,
            @RequestParam(defaultValue = "20") @Min(value = 1, message = "size must be at least 1") @Max(value = 50, message = "size must be at most 50") int size,
            Principal principal
    ) {
        validatePagination(page, size);
        Set<String> categoryNames = categories.stream().map(Enum::name).collect(Collectors.toSet());
        String currentUsername = principal != null ? principal.getName() : null;
        return ResponseEntity.ok(postService.getPostByCategory(categoryNames, page, size, currentUsername));
    }

    /**
     * @deprecated Kept for backward compatibility. Use GET /api/posts?q=.. instead.
     */
    @Deprecated
    @GetMapping("/search")
    public ResponseEntity<PagedResponse<PostResponse>> getPostByKeyword(
            @RequestParam @NotBlank(message = "keyword cannot be blank") @Size(max = 100, message = "keyword cannot exceed 100 characters") String keyword,
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "page must be greater than or equal to 0") int page,
            @RequestParam(defaultValue = "20") @Min(value = 1, message = "size must be at least 1") @Max(value = 50, message = "size must be at most 50") int size,
            Principal principal
    ) {
        validatePagination(page, size);
        String currentUsername = principal != null ? principal.getName() : null;
        return ResponseEntity.ok(postService.getPostByKeyword(keyword, page, size, currentUsername));
    }

    @GetMapping("/{id}")
    public ResponseEntity<PostResponse> getPostById(@PathVariable UUID id, Principal principal) {
        String currentUsername = principal != null ? principal.getName() : null;
        return ResponseEntity.ok(postService.getPostById(id, currentUsername));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletePost(@PathVariable UUID id, Principal principal) {
        postService.deletePost(id, principal.getName());
        return ResponseEntity.noContent().build();
    }
}
