package com.example.exposeit.Like.Servicde;

import com.example.exposeit.Like.DTO.LikeResponse;
import com.example.exposeit.Like.DTO.LikeStatusResponse;
import com.example.exposeit.Like.Entity.Like;
import com.example.exposeit.Like.Event.LikeEvent;
import com.example.exposeit.Like.Event.LikeEventType;
import com.example.exposeit.Like.Exception.PostNotFoundException;
import com.example.exposeit.Like.Repository.LikeRepository;
import com.example.exposeit.Post.Repository.PostRepository;
import com.example.exposeit.User.Entity.User;
import com.example.exposeit.User.Repository.UserRepository;
import org.springframework.transaction.annotation.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class LIkeService {
    private final LikeRepository likeRepository;
    private final PostRepository postRepository;
    private final UserRepository userRepository;
    private final ApplicationEventPublisher applicationEventPublisher;

    @Transactional
    public LikeResponse likePost(UUID postId, String userName){
        if(!postRepository.existsById(postId))
            throw new PostNotFoundException(postId);

        User user = userRepository.findByUserNameIgnoreCase(userName)
                .orElseThrow(() -> new UsernameNotFoundException(userName));

        Instant now = Instant.now();
        int inserted = likeRepository.insertIfAbsent(postId, user.getId(), now);
        if (inserted == 1) {
            postRepository.incrementLikes(postId);
            applicationEventPublisher.publishEvent(new LikeEvent(
                    UUID.randomUUID(), postId, user.getId(), LikeEventType.LIKED, now
            ));
        }

        Like like = likeRepository.findByPostIdAndUserId(postId, user.getId())
                .orElseThrow(() -> new IllegalStateException("Failed to find like for post " + postId + " and user " + user.getId()));

        return LikeResponse.builder()
                .id(like.getId())
                .postId(like.getPostId())
                .userId(like.getUserId())
                .createdAt(like.getCreatedAt())
                .build();
    }

    @Transactional
    public void unlikePost(UUID postId, String userName) {
        if(!postRepository.existsById(postId))
            throw new PostNotFoundException(postId);

        User user = userRepository.findByUserNameIgnoreCase(userName)
                .orElseThrow(() -> new UsernameNotFoundException(userName));

        int deleted = likeRepository.deleteByPostIdAndUserId(postId, user.getId());
        if(deleted>0) {
            postRepository.decrementLikes(postId);
            applicationEventPublisher.publishEvent(new LikeEvent(
                    UUID.randomUUID(), postId, user.getId(), LikeEventType.UNLIKED, Instant.now()
            ));
        }
    }

    @Transactional(readOnly = true)
    public LikeStatusResponse getStatus(UUID postId, String userName) {
        if(!postRepository.existsById(postId))
            throw new PostNotFoundException(postId);

        User user = userRepository.findByUserNameIgnoreCase(userName)
                .orElseThrow(() -> new UsernameNotFoundException(userName));

        boolean liked = likeRepository.existsByPostIdAndUserId(postId, user.getId());
        long count = likeRepository.countByPostId(postId);

        return LikeStatusResponse.builder()
                .liked(liked)
                .likeCount(count)
                .build();
    }
}
