package com.example.exposeit.Like.Repository;

import com.example.exposeit.Like.Entity.Like;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface LikeRepository extends JpaRepository<Like, UUID> {
    Optional<Like> findByPostIdAndUserId(UUID postId, UUID userId);
    boolean existsByPostIdAndUserId(UUID postId, UUID userId);
    long countByPostId(UUID postId);

    @Modifying
    @Query(value = """
      INSERT INTO likes (id, post_id, user_id, created_at)
      VALUES (gen_random_uuid(), :postId, :userId, :createdAt)
      ON CONFLICT (post_id, user_id) DO NOTHING
      """, nativeQuery = true)
    int insertIfAbsent(@Param("postId") UUID postId, @Param("userId") UUID userId, @Param("createdAt") Instant createdAt);

    @Modifying
    int deleteByPostIdAndUserId(UUID postId, UUID userId);

    @Query("SELECT l.postId FROM Like l WHERE l.userId = :userId AND l.postId IN :postIds")
    List<UUID> findLikedPostIdsByUserIdAndPostIds(@Param("userId") UUID userId, @Param("postIds") List<UUID> postIds);
}
