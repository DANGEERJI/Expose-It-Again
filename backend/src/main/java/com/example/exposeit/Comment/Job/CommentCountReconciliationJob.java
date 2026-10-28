package com.example.exposeit.Comment.Job;

import com.example.exposeit.Post.Repository.PostRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Slf4j
@Component
public class CommentCountReconciliationJob {
    private final PostRepository postRepository;
    private final TransactionTemplate transactionTemplate;

    public CommentCountReconciliationJob(PostRepository postRepository, PlatformTransactionManager transactionManager) {
        this.postRepository = postRepository;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
    }

    @Scheduled(fixedRate = 300_000) // 5 min
    public void reconcile() {
        // recently active posts (last 60 minutes) to avoid full-table scans
        Instant since = Instant.now().minus(Duration.ofMinutes(60));
        List<UUID> activePostIds = postRepository.findPostIdsWithRecentActivity(since);

        for (UUID postId : activePostIds) {
            try {
                transactionTemplate.executeWithoutResult(status -> postRepository.reconcileCommentCount(postId));
            } catch (Exception e) {
                log.error("Failed to reconcile comment count for post {}", postId, e);
            }
        }
    }

    @Scheduled(cron = "0 0 3 * * *") // Daily at 3 AM
    public void dailyFullReconcile() {
        try {
            Integer updated = transactionTemplate.execute(status -> postRepository.reconcileAllCommentCounts());
            log.info("Daily full comment count reconciliation complete: {} posts updated", updated != null ? updated : 0);
        } catch (Exception e) {
            log.error("Failed to perform daily full comment count reconciliation", e);
        }
    }
}

