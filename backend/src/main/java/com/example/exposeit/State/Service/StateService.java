package com.example.exposeit.State.Service;

import com.example.exposeit.Post.Entity.IndianState;
import com.example.exposeit.Post.Repository.PostRepository;
import com.example.exposeit.State.DTO.StateSummaryResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class StateService {

    private static final Duration CACHE_DURATION = Duration.ofSeconds(60);

    private final PostRepository postRepository;

    private record CacheEntry(Instant expiresAt, List<StateSummaryResponse> summaries) {}
    private volatile CacheEntry cache = null;

    public List<StateSummaryResponse> getStateSummaries() {
        CacheEntry currentCache = this.cache;
        Instant now = Instant.now();
        if (currentCache != null && now.isBefore(currentCache.expiresAt())) {
            return currentCache.summaries();
        }

        synchronized (this) {
            currentCache = this.cache;
            if (currentCache != null && now.isBefore(currentCache.expiresAt())) {
                return currentCache.summaries();
            }

            List<PostRepository.StatePostCountView> countViews = postRepository.countPostsGroupedByState();
            Map<String, Long> countMap = new HashMap<>();
            for (PostRepository.StatePostCountView view : countViews) {
                if (view.getState() != null) {
                    countMap.put(view.getState().toUpperCase(), view.getPostCount());
                }
            }

            List<StateSummaryResponse> summaries = new ArrayList<>();
            for (IndianState s : IndianState.values()) {
                long count = countMap.getOrDefault(s.getCode().toUpperCase(), 0L);
                summaries.add(new StateSummaryResponse(s.getCode(), s.getName(), count));
            }

            // Sort by state name alphabetically
            summaries.sort(Comparator.comparing(StateSummaryResponse::name));
            List<StateSummaryResponse> immutableSummaries = Collections.unmodifiableList(summaries);

            this.cache = new CacheEntry(now.plus(CACHE_DURATION), immutableSummaries);
            log.info("Refreshed state summaries cache with {} states.", immutableSummaries.size());
            return immutableSummaries;
        }
    }

    public void clearCache() {
        synchronized (this) {
            this.cache = null;
        }
    }
}

