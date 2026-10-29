package com.example.exposeit.Like.Job;

import com.example.exposeit.Post.Entity.Post;
import com.example.exposeit.Post.Repository.PostRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.elasticsearch.core.ElasticsearchOperations;
import org.springframework.data.elasticsearch.core.mapping.IndexCoordinates;
import org.springframework.data.elasticsearch.core.query.UpdateQuery;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.*;

@Slf4j
@Component
@RequiredArgsConstructor
public class LikeCountReconciliationJob {
    private final PostRepository postRepository;
    private final ElasticsearchOperations elasticsearchOperations;
    private final StringRedisTemplate redisTemplate;

    @Scheduled(fixedRate = 300_000) // 5 min
    public void reconcile() {
        try {
            Instant since = Instant.now().minus(Duration.ofMinutes(60));
            List<UUID> activePostIds = postRepository.findPostIdsWithRecentActivity(since);
            if (activePostIds.isEmpty()) {
                return;
            }

            List<Post> activePosts = postRepository.findAllByIdWithAuthor(activePostIds);
            List<UpdateQuery> updateQueries = new ArrayList<>();
            Map<String, String> redisBatch = new HashMap<>();

            for (Post post : activePosts) {
                int likes = post.getLikes() != null ? post.getLikes() : 0;
                updateQueries.add(UpdateQuery.builder(post.getId().toString())
                        .withScript("ctx._source.likes = params.likes")
                        .withParams(Map.of("likes", likes))
                        .build());
                redisBatch.put("post:" + post.getId() + ":likeCount", String.valueOf(likes));
            }

            if (!updateQueries.isEmpty()) {
                elasticsearchOperations.bulkUpdate(updateQueries, IndexCoordinates.of("posts"));
                redisTemplate.opsForValue().multiSet(redisBatch);
                log.info("Reconciled likes for {} active posts", activePosts.size());
            }
        } catch (Exception e) {
            log.error("Failed reconciling active post likes: {}", e.getMessage());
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

        int pageSize = 500;
        int totalReconciled = 0;
        UUID lastId = null;

        while (true) {
            List<Post> chunk = postRepository.findNextChunkKeyset(lastId, PageRequest.of(0, pageSize));
            if (chunk.isEmpty()) {
                break;
            }

            try {
                List<UpdateQuery> updateQueries = new ArrayList<>(chunk.size());
                Map<String, String> redisBatch = new HashMap<>(chunk.size());

                for (Post post : chunk) {
                    int likes = post.getLikes() != null ? post.getLikes() : 0;
                    updateQueries.add(UpdateQuery.builder(post.getId().toString())
                            .withScript("ctx._source.likes = params.likes")
                            .withParams(Map.of("likes", likes))
                            .build());
                    redisBatch.put("post:" + post.getId() + ":likeCount", String.valueOf(likes));
                }

                elasticsearchOperations.bulkUpdate(updateQueries, IndexCoordinates.of("posts"));
                redisTemplate.opsForValue().multiSet(redisBatch);
                totalReconciled += chunk.size();
            } catch (Exception ex) {
                log.warn("Failed bulk updating chunk of {} posts: {}", chunk.size(), ex.getMessage());
            }

            lastId = chunk.get(chunk.size() - 1).getId();
            if (chunk.size() < pageSize) {
                break;
            }
        }

        log.info("Daily full like reconciliation completed: reconciled {} posts in total.", totalReconciled);
    }
}
