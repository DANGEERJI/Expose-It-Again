package com.example.exposeit.Comment.Service;

import com.example.exposeit.Comment.DTO.CommentCreateRequest;
import com.example.exposeit.Comment.DTO.CommentResponse;
import com.example.exposeit.Comment.Entity.Comment;
import com.example.exposeit.Comment.Event.CommentDomainEvent;
import com.example.exposeit.Comment.Event.CommentEventType;
import com.example.exposeit.Comment.Exception.CommentNotFoundException;
import com.example.exposeit.Comment.Exception.InvalidParentCommentException;
import com.example.exposeit.Comment.Exception.RateLimitExceededException;
import com.example.exposeit.Comment.RateLimit.CommentRateLimiter;
import com.example.exposeit.Comment.Repository.CommentRepository;
import com.example.exposeit.Global.DTO.PagedResponse;
import com.example.exposeit.Like.Exception.PostNotFoundException;
import com.example.exposeit.Post.Entity.Post;
import com.example.exposeit.Post.Repository.PostRepository;
import com.example.exposeit.User.Entity.User;
import com.example.exposeit.User.Repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
public class CommentService {

    private static final int MAX_DEPTH = 5;

    private final CommentRepository commentRepository;
    private final PostRepository postRepository;
    private final UserRepository userRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final CommentRateLimiter rateLimiter;

    @Transactional
    public CommentResponse createComment(UUID postId, CommentCreateRequest request, String username) {
        User author = userRepository.findByUserNameIgnoreCase(username)
                .orElseThrow(() -> new UsernameNotFoundException("User not found: " + username));

        if (!rateLimiter.allow(author.getId())) {
            throw new RateLimitExceededException("Too many comment requests. Please wait.");
        }

        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new PostNotFoundException(postId));

        Comment parent = null;
        int depth = 0;
        if (request.parentCommentId() != null) {
            parent = commentRepository.findById(request.parentCommentId())
                    .orElseThrow(() -> new InvalidParentCommentException("Parent not found"));
            if (!parent.getPost().getId().equals(postId)) {
                throw new InvalidParentCommentException("Parent does not belong to this post");
            }
            depth = parent.getDepth() + 1;
            if (depth > MAX_DEPTH) {
                parent = parent.getParentComment();
                depth = MAX_DEPTH;
            }
        }

        Comment saved = commentRepository.save(Comment.builder()
                .post(post)
                .author(author)
                .parentComment(parent)
                .content(request.content())
                .depth(depth)
                .build());

        eventPublisher.publishEvent(new CommentDomainEvent(
                UUID.randomUUID(), saved.getId(), postId, CommentEventType.CREATED));

        return toResponse(saved, 0, List.of());
    }

    @Transactional
    public void deleteComment(UUID postId, UUID commentId, String username) {
        Comment comment = commentRepository.findById(commentId)
                .orElseThrow(() -> new CommentNotFoundException("Comment not found: " + commentId));
        if (!comment.getPost().getId().equals(postId)) {
            throw new CommentNotFoundException("Comment " + commentId + " does not belong to post " + postId);
        }
        User user = userRepository.findByUserNameIgnoreCase(username)
                .orElseThrow(() -> new UsernameNotFoundException("User not found: " + username));
        if (!comment.getAuthor().getId().equals(user.getId())) {
            throw new AccessDeniedException("You do not own this comment");
        }
        int delta = commentRepository.countSubtree(commentId);
        commentRepository.delete(comment); // FK cascade removes reply subtree
        eventPublisher.publishEvent(new CommentDomainEvent(
                UUID.randomUUID(), commentId, postId, CommentEventType.DELETED, delta));
    }

    @Transactional(readOnly = true)
    public PagedResponse<CommentResponse> getRootComments(UUID postId, Pageable pageable) {
        Page<Comment> rootPage = commentRepository.findRootCommentsByPostId(postId, pageable);
        List<UUID> rootIds = rootPage.getContent().stream().map(Comment::getId).toList();
        Map<UUID, Integer> replyCounts = getReplyCountMap(rootIds);

        List<CommentResponse> content = rootPage.getContent().stream()
                .map(c -> toResponse(c, replyCounts.getOrDefault(c.getId(), 0), List.of()))
                .toList();

        return PagedResponse.of(content, rootPage);
    }

    @Transactional(readOnly = true)
    public List<CommentResponse> getReplies(UUID postId, UUID parentCommentId) {
        Comment parent = commentRepository.findById(parentCommentId)
                .orElseThrow(() -> new CommentNotFoundException("Comment not found: " + parentCommentId));
        if (!parent.getPost().getId().equals(postId)) {
            throw new CommentNotFoundException("Comment " + parentCommentId + " does not belong to post " + postId);
        }

        List<Comment> replies = commentRepository.findRepliesByParentId(parentCommentId);
        List<UUID> replyIds = replies.stream().map(Comment::getId).toList();
        Map<UUID, Integer> replyCounts = getReplyCountMap(replyIds);

        return replies.stream()
                .map(c -> toResponse(c, replyCounts.getOrDefault(c.getId(), 0), List.of()))
                .toList();
    }

    private Map<UUID, Integer> getReplyCountMap(List<UUID> parentIds) {
        if (parentIds.isEmpty()) {
            return Collections.emptyMap();
        }
        List<Object[]> counts = commentRepository.countRepliesByParentIds(parentIds);
        Map<UUID, Integer> map = new HashMap<>();
        for (Object[] row : counts) {
            UUID pId = (UUID) row[0];
            Long cnt = (Long) row[1];
            map.put(pId, cnt != null ? cnt.intValue() : 0);
        }
        return map;
    }

    private CommentResponse toResponse(Comment c, int replyCount, List<CommentResponse> replies) {
        return new CommentResponse(
                c.getId(),
                c.getContent(),
                c.getAuthor().getUsername(),
                c.getParentComment() != null ? c.getParentComment().getId() : null,
                c.getDepth(),
                replyCount,
                c.getCreatedAt(),
                replies
        );
    }
}
