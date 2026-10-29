package com.example.exposeit.User.Service;

import com.example.exposeit.Global.DTO.PagedResponse;
import com.example.exposeit.Like.Repository.LikeRepository;
import com.example.exposeit.Post.DTO.PostResponse;
import com.example.exposeit.Post.Entity.Post;
import com.example.exposeit.Post.Repository.PostRepository;
import com.example.exposeit.Post.Service.PostService;
import com.example.exposeit.User.DTO.UserProfileResponse;
import com.example.exposeit.User.Entity.User;
import com.example.exposeit.User.Exception.UserNotFoundException;
import com.example.exposeit.User.Repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class UserService {
    private final UserRepository userRepository;
    private final PostRepository postRepository;
    private final PostService postService;
    private final LikeRepository likeRepository;

    public UserProfileResponse getUserProfile(String username) {
        User user = userRepository.findByUserNameIgnoreCase(username)
                .orElseThrow(() -> new UserNotFoundException("User not found: " + username));

        long postCount = postRepository.countByAuthorId(user.getId());
        return new UserProfileResponse(user.getUsername(), user.getCreatedAt(), postCount);
    }

    public PagedResponse<PostResponse> getUserPosts(String username, int page, int size, String callerUsername) {
        User user = userRepository.findByUserNameIgnoreCase(username)
                .orElseThrow(() -> new UserNotFoundException("User not found: " + username));

        PageRequest pageRequest = PageRequest.of(page, size);
        Page<Post> pageResult = postRepository.findByAuthorIdWithAuthor(user.getId(), pageRequest);

        List<UUID> postIds = pageResult.getContent().stream().map(Post::getId).toList();
        Set<UUID> likedPostIds = Collections.emptySet();
        UUID callerUserId = postService.getUserId(callerUsername);
        if (callerUserId != null && !postIds.isEmpty()) {
            likedPostIds = new HashSet<>(likeRepository.findLikedPostIdsByUserIdAndPostIds(callerUserId, postIds));
        }

        List<PostResponse> content = new ArrayList<>();
        for (Post post : pageResult.getContent()) {
            boolean likedByMe = likedPostIds.contains(post.getId());
            content.add(postService.mapPostToResponse(post, likedByMe));
        }

        return PagedResponse.of(content, pageResult);
    }
}

