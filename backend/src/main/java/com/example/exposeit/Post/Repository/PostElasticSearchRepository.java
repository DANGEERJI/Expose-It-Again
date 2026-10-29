package com.example.exposeit.Post.Repository;

import com.example.exposeit.Post.Entity.PostDocument;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.elasticsearch.repository.ElasticsearchRepository;

import java.util.Set;
import java.util.UUID;

public interface PostElasticSearchRepository extends ElasticsearchRepository<PostDocument, UUID> {
    Page<PostDocument> findByCategoriesIn(Set<String> categories, Pageable pageRequest);
}
