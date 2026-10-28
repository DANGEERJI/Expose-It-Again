package com.example.exposeit.Comment.Repository;

import com.example.exposeit.Comment.Entity.Comment;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface CommentRepository extends JpaRepository<Comment, UUID> {

    @Query(value = """
        SELECT c FROM Comment c JOIN FETCH c.author
        WHERE c.post.id = :postId AND c.parentComment IS NULL
        ORDER BY c.createdAt DESC, c.id DESC
        """,
        countQuery = """
        SELECT count(c) FROM Comment c
        WHERE c.post.id = :postId AND c.parentComment IS NULL
        """)
    Page<Comment> findRootCommentsByPostId(@Param("postId") UUID postId, Pageable pageable);

    @Query("""
        SELECT c FROM Comment c JOIN FETCH c.author
        WHERE c.parentComment.id = :parentId
        ORDER BY c.createdAt ASC, c.id ASC
        """)
    List<Comment> findRepliesByParentId(@Param("parentId") UUID parentId);

    @Query("""
        SELECT c.parentComment.id, COUNT(c)
        FROM Comment c
        WHERE c.parentComment.id IN :parentIds
        GROUP BY c.parentComment.id
        """)
    List<Object[]> countRepliesByParentIds(@Param("parentIds") List<UUID> parentIds);

    boolean existsByIdAndAuthor_Id(UUID commentId, UUID authorId);

    @Query(value = """
        WITH RECURSIVE comment_tree AS (
            SELECT id FROM comments WHERE id = :commentId
            UNION ALL
            SELECT c.id FROM comments c
            INNER JOIN comment_tree ct ON c.parent_comment_id = ct.id
        )
        SELECT CAST(count(*) AS integer) FROM comment_tree
        """, nativeQuery = true)
    int countSubtree(@Param("commentId") UUID commentId);
}
