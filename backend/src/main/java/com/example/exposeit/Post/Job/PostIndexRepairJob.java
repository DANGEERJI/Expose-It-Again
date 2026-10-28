package com.example.exposeit.Post.Job;

import com.example.exposeit.Post.Repository.PostElasticSearchRepository;
import com.example.exposeit.Post.Repository.PostRepository;
import com.example.exposeit.Post.Service.PostIndexSyncService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.elasticsearch.core.ElasticsearchOperations;
import org.springframework.data.elasticsearch.core.mapping.IndexCoordinates;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class PostIndexRepairJob {
    private final PostRepository postRepository;
    private final PostElasticSearchRepository esRepository;
    private final ElasticsearchOperations elasticsearchOperations;
    private final PostIndexSyncService postIndexSyncService;

    // Every 5 min: take Postgres posts created in the last 24h, check/multi-get from ES, index the missing ones
    @Scheduled(fixedRate = 300_000)
    public void repairRecentPosts() {
        try {
            Instant since = Instant.now().minus(Duration.ofHours(24));
            List<UUID> recentPostIds = postRepository.findPostIdsCreatedSince(since);
            if (recentPostIds.isEmpty()) {
                return;
            }

            for (UUID postId : recentPostIds) {
                try {
                    boolean exists = elasticsearchOperations.exists(postId.toString(), IndexCoordinates.of("posts"));
                    if (!exists) {
                        log.info("Repairing missing ES document for post {}", postId);
                        postIndexSyncService.indexPost(postId);
                    }
                } catch (Exception e) {
                    log.warn("Failed checking/repairing post {} in ES: {}", postId, e.getMessage());
                }
            }
        } catch (Exception e) {
            log.error("Error running repairRecentPosts job: {}", e.getMessage());
        }
    }

    // Daily: if ES count < Postgres count, backfill the missing ids in chunks
    @Scheduled(cron = "0 0 4 * * *")
    public void dailyBackfillMissingPosts() {
        try {
            long esCount = esRepository.count();
            long dbCount = postRepository.count();
            if (esCount < dbCount) {
                log.info("ES count ({}) is less than Postgres count ({}). Backfilling missing posts...", esCount, dbCount);
                postIndexSyncService.reindexAll();
            }
        } catch (Exception e) {
            log.error("Error in dailyBackfillMissingPosts job: {}", e.getMessage());
        }
    }
}
