package com.example.exposeit.Post.Job;

import com.example.exposeit.Post.Entity.PostDocument;
import com.example.exposeit.Post.Repository.PostElasticSearchRepository;
import com.example.exposeit.Post.Repository.PostRepository;
import com.example.exposeit.Post.Service.PostIndexSyncService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.elasticsearch.client.elc.NativeQuery;
import org.springframework.data.elasticsearch.core.ElasticsearchOperations;
import org.springframework.data.elasticsearch.core.SearchHits;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.*;

@Slf4j
@Component
@RequiredArgsConstructor
public class PostIndexRepairJob {
    private final PostRepository postRepository;
    private final PostElasticSearchRepository esRepository;
    private final ElasticsearchOperations elasticsearchOperations;
    private final PostIndexSyncService postIndexSyncService;

    // Every 5 min: take Postgres posts created in the last 24h, check/multi-get from ES in bulk, index the missing ones
    @Scheduled(fixedRate = 300_000)
    public void repairRecentPosts() {
        try {
            Instant since = Instant.now().minus(Duration.ofHours(24));
            List<UUID> recentPostIds = postRepository.findPostIdsCreatedSince(since);
            if (recentPostIds.isEmpty()) {
                return;
            }

            int batchSize = 1000;
            Set<UUID> foundIds = new HashSet<>();

            for (int i = 0; i < recentPostIds.size(); i += batchSize) {
                List<UUID> batch = recentPostIds.subList(i, Math.min(i + batchSize, recentPostIds.size()));
                List<String> idStrings = batch.stream().map(UUID::toString).toList();

                NativeQuery query = NativeQuery.builder()
                        .withIds(idStrings)
                        .withPageable(PageRequest.of(0, idStrings.size()))
                        .build();

                SearchHits<PostDocument> hits = elasticsearchOperations.search(query, PostDocument.class);
                hits.getSearchHits().forEach(h -> {
                    if (h.getContent() != null && h.getContent().getId() != null) {
                        foundIds.add(h.getContent().getId());
                    }
                });
            }

            List<UUID> missingIds = recentPostIds.stream()
                    .filter(id -> !foundIds.contains(id))
                    .toList();

            if (!missingIds.isEmpty()) {
                log.info("Repairing {} missing ES documents out of {} recent posts", missingIds.size(), recentPostIds.size());
                for (UUID postId : missingIds) {
                    try {
                        postIndexSyncService.indexPost(postId);
                    } catch (Exception ex) {
                        log.warn("Failed indexing missing post {}: {}", postId, ex.getMessage());
                    }
                }
            } else {
                log.info("Recent post index repair complete: 0 missing out of {} posts checked", recentPostIds.size());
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
