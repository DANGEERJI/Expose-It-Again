package com.example.exposeit.Comment.Job;

import com.example.exposeit.Post.Repository.PostRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class CommentCountReconciliationJob {
    private final PostRepository postRepository;

    @Scheduled(fixedRate = 300_000) // 5 min
    @Transactional
    public void reconcile() {
        // recently active posts (last 60 minutes) to avoid full-table scans
        Instant since = Instant.now().minus(Duration.ofMinutes(60));
        List<UUID> activePostIds = postRepository.findPostIdsWithRecentActivity(since);

        for (UUID postId : activePostIds) {
            try {
                postRepository.reconcileCommentCount(postId);
            } catch (Exception e) {
                log.error("Failed to reconcile comment count for post {}", postId, e);
            }
        }
    }
}
