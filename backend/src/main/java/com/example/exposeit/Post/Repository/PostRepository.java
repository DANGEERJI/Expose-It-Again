package com.example.exposeit.Post.Repository;

import com.example.exposeit.Post.Entity.Post;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface PostRepository extends JpaRepository<Post, UUID> {
    @Modifying
    @Query("UPDATE Post p SET p.likes = p.likes + 1 WHERE p.id = :postId")
    void incrementLikes(@Param("postId") UUID postId);

    @Modifying
    @Query("UPDATE Post p SET p.likes = CASE WHEN p.likes > 0 THEN p.likes - 1 ELSE 0 END WHERE p.id = :postId")
    void decrementLikes(@Param("postId") UUID postId);

    @Modifying
    @Query("UPDATE Post p SET p.commentCount = p.commentCount + 1 WHERE p.id = :postId")
    void incrementCommentCount(@Param("postId") UUID postId);

    @Modifying
    @Query("UPDATE Post p SET p.commentCount = p.commentCount - 1 WHERE p.id = :postId AND p.commentCount > 0")
    void decrementCommentCount(@Param("postId") UUID postId);

    @Modifying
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

    @Query("SELECT p.id AS id, p.commentCount AS commentCount FROM Post p WHERE p.id IN :ids")
    List<PostCommentCountView> findCommentCountsByIdIn(@Param("ids") List<UUID> ids);
}

