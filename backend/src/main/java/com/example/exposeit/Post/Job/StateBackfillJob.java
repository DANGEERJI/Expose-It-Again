package com.example.exposeit.Post.Job;

import com.example.exposeit.Post.Entity.IndianState;
import com.example.exposeit.Post.Entity.Post;
import com.example.exposeit.Post.Repository.PostRepository;
import com.example.exposeit.Post.Service.StateResolverService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Slf4j
@Component
@ConditionalOnProperty(name = "exposeit.geo.backfill-on-startup", havingValue = "true")
@RequiredArgsConstructor
public class StateBackfillJob {

    private final PostRepository postRepository;
    private final StateResolverService stateResolverService;
    private final PlatformTransactionManager transactionManager;

    @EventListener(ApplicationReadyEvent.class)
    public void runBackfill() {
        try {
            log.info("Starting post state backfill job...");
            int resolvedCount = 0;
            int unresolvedCount = 0;
            int totalProcessed = 0;
            int pageSize = 500;
            UUID lastId = null;

            TransactionTemplate txTemplate = new TransactionTemplate(transactionManager);

            while (true) {
                final UUID currentLastId = lastId;
                List<Post> chunk = txTemplate.execute(status ->
                        postRepository.findNextNullStateChunkKeyset(currentLastId, PageRequest.of(0, pageSize))
                );

                if (chunk == null || chunk.isEmpty()) {
                    break;
                }

                int chunkResolved = 0;
                int chunkUnresolved = 0;

                final List<Post> postsToUpdate = chunk;
                txTemplate.executeWithoutResult(status -> {
                    for (Post post : postsToUpdate) {
                        if (post.getLatitude() != null && post.getLongitude() != null) {
                            Optional<IndianState> state = stateResolverService.resolve(post.getLatitude(), post.getLongitude());
                            if (state.isPresent()) {
                                post.setState(state.get().getCode());
                                postRepository.save(post);
                            }
                        }
                    }
                });

                for (Post post : chunk) {
                    if (post.getState() != null) {
                        chunkResolved++;
                    } else {
                        chunkUnresolved++;
                    }
                }

                resolvedCount += chunkResolved;
                unresolvedCount += chunkUnresolved;
                totalProcessed += chunk.size();
                lastId = chunk.get(chunk.size() - 1).getId();

                if (chunk.size() < pageSize) {
                    break;
                }
            }

            log.info("State backfill job completed. Total checked: {}, Resolved: {}, Unresolved (kept NULL): {}",
                    totalProcessed, resolvedCount, unresolvedCount);
        } catch (Exception e) {
            log.error("Error during post state backfill job (guarded, startup continuing): {}", e.getMessage(), e);
        }
    }
}

