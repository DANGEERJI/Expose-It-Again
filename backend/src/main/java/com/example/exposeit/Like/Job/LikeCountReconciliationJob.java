package com.example.exposeit.Like.Job;

import com.example.exposeit.Post.Entity.Post;
import com.example.exposeit.Post.Repository.PostRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.elasticsearch.core.ElasticsearchOperations;
import org.springframework.data.elasticsearch.core.mapping.IndexCoordinates;
import org.springframework.data.elasticsearch.core.query.UpdateQuery;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class LikeCountReconciliationJob {
    private final PostRepository postRepository;
    private final ElasticsearchOperations elasticsearchOperations;
    private final StringRedisTemplate redisTemplate;

    @Scheduled(fixedRate = 300_000) // 5 min
    public void reconcile() {
        Instant since = Instant.now().minus(Duration.ofMinutes(60));
        List<UUID> activePostIds = postRepository.findPostIdsWithRecentActivity(since);

        for (UUID postId : activePostIds) {
            try {
                Post post = postRepository.findById(postId).orElse(null);
                if (post != null) {
                    int likes = post.getLikes() != null ? post.getLikes() : 0;
                    UpdateQuery updateQuery = UpdateQuery.builder(postId.toString())
                            .withScript("ctx._source.likes = params.likes")
                            .withParams(Map.of("likes", likes))
                            .build();
                    elasticsearchOperations.update(updateQuery, IndexCoordinates.of("posts"));

                    String countKey = "post:" + postId + ":likeCount";
                    redisTemplate.opsForValue().set(countKey, String.valueOf(likes));
                }
            } catch (Exception e) {
                log.warn("Failed to reconcile likes for post {}: {}", postId, e.getMessage());
            }
        }
    }

    @Scheduled(cron = "0 0 3 * * *")
    public void dailyFullReconcile() {
        log.info("Starting daily full like reconciliation...");
        try {
            int updatedRows = postRepository.reconcileAllPostLikes();
            log.info("Reconciled {} post like counts in Postgres", updatedRows);
        } catch (Exception e) {
            log.error("Failed to run reconcileAllPostLikes: {}", e.getMessage());
        }

        List<Post> allPosts = postRepository.findAll();
        for (Post post : allPosts) {
            try {
                int likes = post.getLikes() != null ? post.getLikes() : 0;
                String countKey = "post:" + post.getId() + ":likeCount";
                String redisVal = redisTemplate.opsForValue().get(countKey);
                Integer redisCount = redisVal != null ? Integer.parseInt(redisVal) : null;

                if (redisCount == null || redisCount != likes) {
                    redisTemplate.opsForValue().set(countKey, String.valueOf(likes));
                }

                UpdateQuery updateQuery = UpdateQuery.builder(post.getId().toString())
                        .withScript("ctx._source.likes = params.likes")
                        .withParams(Map.of("likes", likes))
                        .build();
                elasticsearchOperations.update(updateQuery, IndexCoordinates.of("posts"));
            } catch (Exception e) {
                log.warn("Failed daily full like reconciliation for post {}: {}", post.getId(), e.getMessage());
            }
        }
        log.info("Daily full like reconciliation completed.");
    }
}
