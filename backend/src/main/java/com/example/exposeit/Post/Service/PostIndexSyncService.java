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
        this.transactionTemplate.setPropagationBehavior(org.springframework.transaction.TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.transactionTemplate.setReadOnly(true);
    }

    public void indexPost(UUID postId) {
        transactionTemplate.executeWithoutResult(status -> {
            Post post = postRepository.findByIdWithAuthor(postId).orElse(null);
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
        int pageSize = 500;
        int total = 0;
        UUID lastId = null;

        while (true) {
            final UUID currentLastId = lastId;
            List<PostDocument> chunkDocs = transactionTemplate.execute(status -> {
                List<Post> chunk = postRepository.findNextChunkKeyset(
                        currentLastId, PageRequest.of(0, pageSize)
                );
                if (chunk.isEmpty()) {
                    return Collections.emptyList();
                }
                return chunk.stream().map(this::toPostDocument).toList();
            });

            if (chunkDocs == null || chunkDocs.isEmpty()) {
                break;
            }

            esRepository.saveAll(chunkDocs);
            total += chunkDocs.size();
            lastId = chunkDocs.get(chunkDocs.size() - 1).getId();

            if (chunkDocs.size() < pageSize) {
                break;
            }
        }

        log.info("Reindexed {} posts into Elasticsearch", total);
        return total;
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
        String exactGeoHash = (post.getLatitude() != null && post.getLongitude() != null)
                ? SpatialIndexingUtils.getExactGeoHash(post.getLatitude(), post.getLongitude())
                : null;
        String prefixGeoHash = (post.getLatitude() != null && post.getLongitude() != null)
                ? SpatialIndexingUtils.getBoundingBoxPrefix(post.getLatitude(), post.getLongitude())
                : null;
        Set<String> stringCategories = post.getCategories() != null
                ? post.getCategories().stream().map(Enum::name).collect(Collectors.toSet())
                : Collections.emptySet();

        List<String> mediaList = Collections.emptyList();
        try {
            if (post.getMediaFiles() != null) {
                mediaList = new java.util.ArrayList<>(post.getMediaFiles());
            }
        } catch (Exception ignored) {}

        return PostDocument.builder()
                .id(post.getId())
                .authorName(post.getAuthor() != null ? post.getAuthor().getUsername() : null)
                .title(post.getTitle())
                .description(post.getDescription())
                .latitude(post.getLatitude())
                .longitude(post.getLongitude())
                .location((post.getLatitude() != null && post.getLongitude() != null)
                        ? new org.springframework.data.elasticsearch.core.geo.GeoPoint(post.getLatitude(), post.getLongitude())
                        : null)
                .geohash(exactGeoHash)
                .geohashPrefix(prefixGeoHash)
                .categories(stringCategories)
                .mediaFiles(mediaList)
                .likes(post.getLikes() != null ? post.getLikes() : 0)
                .createdAtEpoch(post.getCreatedAt() != null ? post.getCreatedAt().toEpochMilli() : Instant.now().toEpochMilli())
                .build();
    }
}
