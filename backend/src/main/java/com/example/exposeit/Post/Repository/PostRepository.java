package com.example.exposeit.Post.Repository;

import com.example.exposeit.Post.Entity.Post;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PostRepository extends JpaRepository<Post, UUID> {
    public interface StatePostCountView {
        String getState();
        long getPostCount();
    }

    @Modifying(clearAutomatically = true)
    @Query("UPDATE Post p SET p.likes = p.likes + 1 WHERE p.id = :postId")
    void incrementLikes(@Param("postId") UUID postId);

    @Modifying(clearAutomatically = true)
    @Query("UPDATE Post p SET p.likes = CASE WHEN p.likes > 0 THEN p.likes - 1 ELSE 0 END WHERE p.id = :postId")
    void decrementLikes(@Param("postId") UUID postId);

    @Modifying(clearAutomatically = true)
    @Query("UPDATE Post p SET p.commentCount = p.commentCount + 1 WHERE p.id = :postId")
    void incrementCommentCount(@Param("postId") UUID postId);

    @Modifying(clearAutomatically = true)
    @Query("UPDATE Post p SET p.commentCount = p.commentCount - 1 WHERE p.id = :postId AND p.commentCount > 0")
    void decrementCommentCount(@Param("postId") UUID postId);

    @Modifying(clearAutomatically = true)
    @Query("UPDATE Post p SET p.commentCount = CASE WHEN p.commentCount >= :delta THEN p.commentCount - :delta ELSE 0 END WHERE p.id = :postId")
    void decrementCommentCountBy(@Param("postId") UUID postId, @Param("delta") int delta);

    @Modifying
    @Query("""
        UPDATE Post p SET p.commentCount = (
            SELECT COUNT(c) FROM Comment c WHERE c.post.id = p.id
        ) WHERE p.id = :postId
        """)
    void reconcileCommentCount(@Param("postId") UUID postId);

    @Query(value = """
        SELECT id FROM posts WHERE created_at >= :since
        UNION
        SELECT post_id AS id FROM comments WHERE created_at >= :since
        UNION
        SELECT post_id AS id FROM likes WHERE created_at >= :since
        """, nativeQuery = true)
    List<UUID> findPostIdsWithRecentActivity(@Param("since") Instant since);

    @Modifying
    @Query(value = """
        UPDATE posts p
        SET comment_count = (
            SELECT COUNT(c.id) FROM comments c WHERE c.post_id = p.id
        )
        WHERE comment_count IS DISTINCT FROM (
            SELECT COUNT(c.id) FROM comments c WHERE c.post_id = p.id
        )
        """, nativeQuery = true)
    int reconcileAllCommentCounts();

    @Modifying
    @Query(value = """
        UPDATE posts p
        SET likes = (
            SELECT COUNT(l.id) FROM likes l WHERE l.post_id = p.id
        )
        WHERE likes IS DISTINCT FROM (
            SELECT COUNT(l.id) FROM likes l WHERE l.post_id = p.id
        )
        """, nativeQuery = true)
    int reconcileAllPostLikes();

    @Query("SELECT p.id AS id, p.commentCount AS commentCount FROM Post p WHERE p.id IN :ids")
    List<PostCommentCountView> findCommentCountsByIdIn(@Param("ids") List<UUID> ids);

    @Query("SELECT p.id FROM Post p WHERE p.createdAt >= :since")
    List<UUID> findPostIdsCreatedSince(@Param("since") Instant since);

    @Query("SELECT p FROM Post p JOIN FETCH p.author WHERE (:lastId IS NULL OR p.id > :lastId) ORDER BY p.id ASC")
    List<Post> findNextChunkKeyset(@Param("lastId") UUID lastId, Pageable pageable);

    @Query("SELECT p FROM Post p WHERE p.state IS NULL AND (:lastId IS NULL OR p.id > :lastId) ORDER BY p.id ASC")
    List<Post> findNextNullStateChunkKeyset(@Param("lastId") UUID lastId, Pageable pageable);

    @Query("SELECT p.state AS state, COUNT(p) AS postCount FROM Post p WHERE p.state IS NOT NULL GROUP BY p.state")
    List<StatePostCountView> countPostsGroupedByState();

    @Query("SELECT p FROM Post p JOIN FETCH p.author WHERE p.id = :id")
    Optional<Post> findByIdWithAuthor(@Param("id") UUID id);

    @Query("SELECT p FROM Post p JOIN FETCH p.author WHERE p.id IN :ids")
    List<Post> findAllByIdWithAuthor(@Param("ids") List<UUID> ids);

    long countByAuthorId(UUID authorId);

    @Query(value = "SELECT p FROM Post p JOIN FETCH p.author WHERE p.author.id = :authorId ORDER BY p.createdAt DESC",
           countQuery = "SELECT COUNT(p) FROM Post p WHERE p.author.id = :authorId")
    Page<Post> findByAuthorIdWithAuthor(@Param("authorId") UUID authorId, Pageable pageable);
}
