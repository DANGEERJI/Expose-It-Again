package com.example.exposeit.like;

import com.example.exposeit.Like.DTO.LikeResponse;
import com.example.exposeit.Like.DTO.LikeStatusResponse;
import com.example.exposeit.Like.Entity.Like;
import com.example.exposeit.Like.Event.LikeEvent;
import com.example.exposeit.Like.Servicde.LIkeService;
import com.example.exposeit.Like.Repository.LikeRepository;
import com.example.exposeit.Post.Repository.PostRepository;
import com.example.exposeit.User.Entity.User;
import com.example.exposeit.User.Repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class LikeServiceTest {

    @Mock
    private LikeRepository likeRepository;

    @Mock
    private PostRepository postRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private ApplicationEventPublisher applicationEventPublisher;

    @InjectMocks
    private LIkeService likeService;

    private User user;
    private UUID postId;

    @BeforeEach
    void setUp() {
        postId = UUID.randomUUID();
        user = User.builder()
                .id(UUID.randomUUID())
                .userName("liker")
                .email("liker@example.com")
                .build();
    }

    @Test
    void likePost_Success() {
        when(postRepository.existsById(postId)).thenReturn(true);
        when(userRepository.findByUserName("liker")).thenReturn(Optional.of(user));

        Like savedLike = Like.builder()
                .id(UUID.randomUUID())
                .postId(postId)
                .userId(user.getId())
                .createdAt(Instant.now())
                .build();

        when(likeRepository.save(any(Like.class))).thenReturn(savedLike);

        LikeResponse response = likeService.likePost(postId, "liker");

        assertNotNull(response);
        assertEquals(postId, response.getPostId());
        assertEquals(user.getId(), response.getUserId());

        verify(postRepository, times(1)).incrementLikes(postId);
        verify(applicationEventPublisher, times(1)).publishEvent(any(LikeEvent.class));
    }

    @Test
    void unlikePost_Success() {
        when(postRepository.existsById(postId)).thenReturn(true);
        when(userRepository.findByUserName("liker")).thenReturn(Optional.of(user));
        when(likeRepository.deleteByPostIdAndUserId(postId, user.getId())).thenReturn(1);

        likeService.unlikePost(postId, "liker");

        verify(postRepository, times(1)).decrementLikes(postId);
        verify(applicationEventPublisher, times(1)).publishEvent(any(LikeEvent.class));
    }

    @Test
    void getStatus_ReturnsLikedAndCount() {
        when(postRepository.existsById(postId)).thenReturn(true);
        when(userRepository.findByUserName("liker")).thenReturn(Optional.of(user));
        when(likeRepository.existsByPostIdAndUserId(postId, user.getId())).thenReturn(true);
        when(likeRepository.countByPostId(postId)).thenReturn(15L);

        LikeStatusResponse status = likeService.getStatus(postId, "liker");

        assertNotNull(status);
        assertTrue(status.isLiked());
        assertEquals(15L, status.getLikeCount());
    }
}
