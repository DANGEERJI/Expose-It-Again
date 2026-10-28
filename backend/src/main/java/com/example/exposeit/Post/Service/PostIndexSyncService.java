package com.example.exposeit.Post.Service;

import com.example.exposeit.Post.Entity.Post;
import com.example.exposeit.Post.Entity.PostDocument;
import com.example.exposeit.Post.Event.PostCreatedEvent;
import com.example.exposeit.Post.Repository.PostElasticSearchRepository;
import com.example.exposeit.Post.Repository.PostRepository;
import com.example.exposeit.Post.Utils.SpatialIndexingUtils;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
public class PostIndexSyncService {
    private final PostRepository postRepository;
    private final PostElasticSearchRepository esRepository;
    private final TransactionTemplate transactionTemplate;

    @Value("${exposeit.search.reindex-on-startup:true}")
    private boolean reindexOnStartup;

    public PostIndexSyncService(PostRepository postRepository,
                                PostElasticSearchRepository esRepository,
                                PlatformTransactionManager transactionManager) {
        this.postRepository = postRepository;
        this.esRepository = esRepository;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.transactionTemplate.setReadOnly(true);
    }

    public void indexPost(UUID postId) {
        transactionTemplate.executeWithoutResult(status -> {
            Post post = postRepository.findById(postId).orElse(null);
            if (post == null) {
                log.warn("Post {} not found in Postgres, skipping indexing", postId);
                return;
            }
            PostDocument doc = toPostDocument(post);
            esRepository.save(doc);
            log.info("Successfully indexed post {} into Elasticsearch", postId);
        });
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onPostCreated(PostCreatedEvent event) {
        try {
            indexPost(event.postId());
        } catch (Exception e) {
            log.error("Failed to index post in Elasticsearch after commit for post {}: {}", event.postId(), e.getMessage());
        }
    }

    public int reindexAll() {
        Integer count = transactionTemplate.execute(status -> {
            int page = 0;
            int pageSize = 500;
            int total = 0;
            Page<Post> postPage;
            do {
                postPage = postRepository.findAll(PageRequest.of(page, pageSize, Sort.by("id")));
                List<PostDocument> docs = postPage.getContent().stream()
                        .map(this::toPostDocument)
                        .toList();
                if (!docs.isEmpty()) {
                    esRepository.saveAll(docs);
                    total += docs.size();
                }
                page++;
            } while (postPage.hasNext());

            log.info("Reindexed {} posts into Elasticsearch", total);
            return total;
        });

        return count != null ? count : 0;
    }


    @EventListener(ApplicationReadyEvent.class)
    public void onApplicationReady() {
        if (!reindexOnStartup) {
            return;
        }
        try {
            long esCount = esRepository.count();
            long dbCount = postRepository.count();
            if (esCount == 0 && dbCount > 0) {
                log.info("Elasticsearch index is empty but Postgres has {} posts. Running reindexAll()...", dbCount);
                int indexed = reindexAll();
                log.info("Startup reindexing complete: {} posts indexed.", indexed);
            }
        } catch (Exception e) {
            log.error("Failed to check or perform startup reindexing: {}", e.getMessage(), e);
        }
    }

    public PostDocument toPostDocument(Post post) {
        String exactGeoHash = SpatialIndexingUtils.getExactGeoHash(post.getLatitude(), post.getLongitude());
        String prefixGeoHash = SpatialIndexingUtils.getBoundingBoxPrefix(post.getLatitude(), post.getLongitude());
        Set<String> stringCategories = post.getCategories() != null
                ? post.getCategories().stream().map(Enum::name).collect(Collectors.toSet())
                : Collections.emptySet();

        return PostDocument.builder()
                .id(post.getId())
                .authorName(post.getAuthor() != null ? post.getAuthor().getUsername() : null)
                .title(post.getTitle())
                .description(post.getDescription())
                .latitude(post.getLatitude())
                .longitude(post.getLongitude())
                .geohash(exactGeoHash)
                .geohashPrefix(prefixGeoHash)
                .categories(stringCategories)
                .mediaFiles(post.getMediaFiles() != null ? post.getMediaFiles() : Collections.emptyList())
                .likes(post.getLikes() != null ? post.getLikes() : 0)
                .createdAtEpoch(post.getCreatedAt() != null ? post.getCreatedAt().toEpochMilli() : Instant.now().toEpochMilli())
                .build();
    }
}
