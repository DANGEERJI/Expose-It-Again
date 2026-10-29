package com.example.exposeit.post;

import com.example.exposeit.Post.Entity.PostDocument;
import com.example.exposeit.Post.Job.PostIndexRepairJob;
import com.example.exposeit.Post.Repository.PostElasticSearchRepository;
import com.example.exposeit.Post.Repository.PostRepository;
import com.example.exposeit.Post.Service.PostIndexSyncService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.elasticsearch.core.ElasticsearchOperations;
import org.springframework.data.elasticsearch.core.SearchHit;
import org.springframework.data.elasticsearch.core.SearchHits;
import org.springframework.data.elasticsearch.core.query.Query;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PostIndexRepairJobTest {

    @Mock
    private PostRepository postRepository;

    @Mock
    private PostElasticSearchRepository esRepository;

    @Mock
    private ElasticsearchOperations elasticsearchOperations;

    @Mock
    private PostIndexSyncService postIndexSyncService;

    @InjectMocks
    private PostIndexRepairJob repairJob;

    @Test
    void repairRecentPosts_FindsMissingDoc_IndexesMissingPost() {
        UUID post1 = UUID.randomUUID();
        UUID post2 = UUID.randomUUID();
        when(postRepository.findPostIdsCreatedSince(any(Instant.class))).thenReturn(List.of(post1, post2));

        SearchHits<PostDocument> searchHits = mock(SearchHits.class);
        SearchHit<PostDocument> searchHit = mock(SearchHit.class);
        PostDocument doc1 = PostDocument.builder().id(post1).build();
        when(searchHit.getContent()).thenReturn(doc1);
        doReturn(List.of(searchHit)).when(searchHits).getSearchHits();
        when(elasticsearchOperations.search(any(Query.class), eq(PostDocument.class))).thenReturn(searchHits);

        repairJob.repairRecentPosts();

        verify(postIndexSyncService, never()).indexPost(post1);
        verify(postIndexSyncService, times(1)).indexPost(post2);
    }

    @Test
    void dailyBackfillMissingPosts_WhenEsCountLessThanDbCount_TriggersReindexAll() {
        when(esRepository.count()).thenReturn(10L);
        when(postRepository.count()).thenReturn(20L);

        repairJob.dailyBackfillMissingPosts();

        verify(postIndexSyncService, times(1)).reindexAll();
    }

    @Test
    void dailyBackfillMissingPosts_WhenCountsEqual_DoesNotTriggerReindexAll() {
        when(esRepository.count()).thenReturn(20L);
        when(postRepository.count()).thenReturn(20L);

        repairJob.dailyBackfillMissingPosts();

        verify(postIndexSyncService, never()).reindexAll();
    }
}
