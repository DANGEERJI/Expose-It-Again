package com.example.exposeit.Post.Service;

import com.example.exposeit.Post.Entity.Post;
import com.example.exposeit.Post.Entity.PostDocument;
import com.example.exposeit.Post.Event.PostCreatedEvent;
import com.example.exposeit.Post.Repository.PostElasticSearchRepository;
import com.example.exposeit.Post.Repository.PostRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.elasticsearch.core.ElasticsearchOperations;
import org.springframework.data.elasticsearch.core.IndexOperations;
import org.springframework.data.elasticsearch.core.geo.GeoPoint;
import org.springframework.data.elasticsearch.core.mapping.IndexCoordinates;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
public class PostIndexSyncService {
    public static final int INDEX_VERSION = 3;

    private final PostRepository postRepository;
    private final PostElasticSearchRepository esRepository;
    private final ElasticsearchOperations elasticsearchOperations;
    private final TransactionTemplate transactionTemplate;

    @Value("${exposeit.search.reindex-on-startup:true}")
    private boolean reindexOnStartup;

    public PostIndexSyncService(PostRepository postRepository,
                                PostElasticSearchRepository esRepository,
                                ElasticsearchOperations elasticsearchOperations,
                                PlatformTransactionManager transactionManager) {
        this.postRepository = postRepository;
        this.esRepository = esRepository;
        this.elasticsearchOperations = elasticsearchOperations;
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
            log.info("Startup reindexing disabled by configuration.");
            return;
        }
        try {
            IndexOperations indexOps = elasticsearchOperations.indexOps(PostDocument.class);
            boolean exists = indexOps.exists();
            boolean hasGeoPoint = exists && checkGeoPointMapping(indexOps);
            boolean versionMatches = exists && checkIndexVersion();

            if (!exists || !hasGeoPoint || !versionMatches) {
                log.info("Elasticsearch 'posts' index recreation required (exists={}, hasGeoPoint={}, versionMatches={}, targetVersion={}). Recreating...",
                        exists, hasGeoPoint, versionMatches, INDEX_VERSION);
                if (exists) {
                    indexOps.delete();
                }
                indexOps.create();
                indexOps.putMapping(indexOps.createMapping(PostDocument.class));
                recordIndexVersion();
                log.info("Recreated Elasticsearch 'posts' index with current mapping (Index version: {}).", INDEX_VERSION);
                int indexed = reindexAll();
                log.info("Startup reindexing complete after recreate: {} posts indexed.", indexed);
            } else {
                log.info("Elasticsearch 'posts' index verified with geo_point mapping (Index version: {}).", INDEX_VERSION);
                long esCount = esRepository.count();
                long dbCount = postRepository.count();
                if (esCount == 0 && dbCount > 0) {
                    log.info("Elasticsearch index is empty but Postgres has {} posts. Running reindexAll()...", dbCount);
                    int indexed = reindexAll();
                    log.info("Startup reindexing complete: {} posts indexed.", indexed);
                }
            }
        } catch (Exception e) {
            log.error("Failed to verify/recreate Elasticsearch index on startup (guarded, application continuing): {}", e.getMessage(), e);
        }
    }

    private boolean checkGeoPointMapping(IndexOperations indexOps) {
        try {
            Map<String, Object> mapping = indexOps.getMapping();
            if (mapping == null) return false;
            Object propertiesObj = mapping.get("properties");
            if (propertiesObj instanceof Map<?, ?> props) {
                Object locationObj = props.get("location");
                if (locationObj instanceof Map<?, ?> locMap) {
                    return "geo_point".equals(locMap.get("type"));
                }
            }
        } catch (Exception e) {
            log.warn("Could not read mapping for 'posts' index: {}", e.getMessage());
        }
        return false;
    }

    private boolean checkIndexVersion() {
        try {
            IndexCoordinates metaCoord = IndexCoordinates.of("exposeit_meta");
            if (!elasticsearchOperations.indexOps(metaCoord).exists()) {
                return false;
            }
            Map<?, ?> doc = elasticsearchOperations.get("index_version", Map.class, metaCoord);
            if (doc != null && Integer.valueOf(INDEX_VERSION).equals(doc.get("version"))) {
                return true;
            }
        } catch (Exception e) {
            log.warn("Could not read index version from ES: {}", e.getMessage());
        }
        return false;
    }

    private void recordIndexVersion() {
        try {
            IndexCoordinates metaCoord = IndexCoordinates.of("exposeit_meta");
            if (!elasticsearchOperations.indexOps(metaCoord).exists()) {
                elasticsearchOperations.indexOps(metaCoord).create();
            }
            elasticsearchOperations.save(Map.of("id", "index_version", "version", INDEX_VERSION), metaCoord);
        } catch (Exception e) {
            log.warn("Could not save index version to ES: {}", e.getMessage());
        }
    }

    public PostDocument toPostDocument(Post post) {
        Set<String> stringCategories = post.getCategories() != null
                ? post.getCategories().stream().map(Enum::name).collect(Collectors.toSet())
                : Collections.emptySet();

        List<String> mediaList = post.getMediaFiles() != null
                ? new ArrayList<>(post.getMediaFiles())
                : Collections.emptyList();

        GeoPoint geoPoint = (post.getLatitude() != null && post.getLongitude() != null)
                ? new GeoPoint(post.getLatitude(), post.getLongitude())
                : null;

        return PostDocument.builder()
                .id(post.getId())
                .authorName(post.getAuthor() != null ? post.getAuthor().getUsername() : null)
                .title(post.getTitle())
                .description(post.getDescription())
                .latitude(post.getLatitude())
                .longitude(post.getLongitude())
                .state(post.getState())
                .location(geoPoint)
                .categories(stringCategories)
                .mediaFiles(mediaList)
                .likes(post.getLikes() != null ? post.getLikes() : 0)
                .createdAtEpoch(post.getCreatedAt() != null ? post.getCreatedAt().toEpochMilli() : Instant.now().toEpochMilli())
                .build();
    }
}
