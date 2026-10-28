package com.example.exposeit.post;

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
import org.springframework.data.elasticsearch.core.mapping.IndexCoordinates;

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
        when(elasticsearchOperations.exists(eq(post1.toString()), any(IndexCoordinates.class))).thenReturn(true);
        when(elasticsearchOperations.exists(eq(post2.toString()), any(IndexCoordinates.class))).thenReturn(false);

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
