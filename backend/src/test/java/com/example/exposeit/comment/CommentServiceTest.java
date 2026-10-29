package com.example.exposeit.comment;

import com.example.exposeit.Comment.DTO.CommentCreateRequest;
import com.example.exposeit.Comment.DTO.CommentResponse;
import com.example.exposeit.Comment.Entity.Comment;
import com.example.exposeit.Comment.Event.CommentDomainEvent;
import com.example.exposeit.Comment.Exception.CommentNotFoundException;
import com.example.exposeit.Comment.Exception.InvalidParentCommentException;
import com.example.exposeit.Comment.Exception.RateLimitExceededException;
import com.example.exposeit.Comment.RateLimit.CommentRateLimiter;
import com.example.exposeit.Comment.Repository.CommentRepository;
import com.example.exposeit.Comment.Service.CommentService;
import com.example.exposeit.Global.DTO.PagedResponse;
import com.example.exposeit.Post.Entity.Post;
import com.example.exposeit.Post.Repository.PostRepository;
import com.example.exposeit.User.Entity.User;
import com.example.exposeit.User.Repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;

import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CommentServiceTest {

    @Mock
    private CommentRepository commentRepository;

    @Mock
    private PostRepository postRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private ApplicationEventPublisher eventPublisher;

    @Mock
    private CommentRateLimiter rateLimiter;

    @InjectMocks
    private CommentService commentService;

    private User author;
    private Post post;

    @BeforeEach
    void setUp() {
        author = User.builder()
                .id(UUID.randomUUID())
                .userName("testuser")
                .email("test@example.com")
                .build();

        post = Post.builder()
                .id(UUID.randomUUID())
                .title("Sample Post")
                .description("Sample description")
                .author(author)
                .build();
    }

    @Test
    void createComment_RootComment_Success() {
        when(userRepository.findByUserNameIgnoreCase("testuser")).thenReturn(Optional.of(author));
        when(rateLimiter.allow(author.getId())).thenReturn(true);
        when(postRepository.findById(post.getId())).thenReturn(Optional.of(post));
        when(commentRepository.save(any(Comment.class))).thenAnswer(invocation -> {
            Comment c = invocation.getArgument(0);
            c.setId(UUID.randomUUID());
            c.setCreatedAt(Instant.now());
            return c;
        });

        CommentCreateRequest request = new CommentCreateRequest("Hello world", null);
        CommentResponse response = commentService.createComment(post.getId(), request, "testuser");

        assertNotNull(response);
        assertEquals("Hello world", response.content());
        assertEquals("testuser", response.authorUsername());
        assertEquals(0, response.depth());
        assertEquals(0, response.replyCount());
        assertNull(response.parentCommentId());
        verify(eventPublisher, times(1)).publishEvent(any(CommentDomainEvent.class));
    }

    @Test
    void createComment_RateLimitExceeded_ThrowsException() {
        when(userRepository.findByUserNameIgnoreCase("testuser")).thenReturn(Optional.of(author));
        when(rateLimiter.allow(author.getId())).thenReturn(false);

        CommentCreateRequest request = new CommentCreateRequest("Spam", null);
        assertThrows(RateLimitExceededException.class, () ->
                commentService.createComment(post.getId(), request, "testuser"));

        verify(commentRepository, never()).save(any());
    }

    @Test
    void createComment_CrossPostParent_ThrowsInvalidParentCommentException() {
        Post otherPost = Post.builder().id(UUID.randomUUID()).build();
        Comment parentFromOtherPost = Comment.builder()
                .id(UUID.randomUUID())
                .post(otherPost)
                .author(author)
                .depth(0)
                .build();

        when(userRepository.findByUserNameIgnoreCase("testuser")).thenReturn(Optional.of(author));
        when(rateLimiter.allow(author.getId())).thenReturn(true);
        when(postRepository.findById(post.getId())).thenReturn(Optional.of(post));
        when(commentRepository.findById(parentFromOtherPost.getId())).thenReturn(Optional.of(parentFromOtherPost));

        CommentCreateRequest request = new CommentCreateRequest("Reply to other post", parentFromOtherPost.getId());
        assertThrows(InvalidParentCommentException.class, () ->
                commentService.createComment(post.getId(), request, "testuser"));
    }

    @Test
    void createComment_DepthCapping_ReParentsAtMaxDepth() {
        // Build a chain at depth 5
        Comment c0 = Comment.builder().id(UUID.randomUUID()).post(post).depth(0).build();
        Comment c1 = Comment.builder().id(UUID.randomUUID()).post(post).parentComment(c0).depth(1).build();
        Comment c2 = Comment.builder().id(UUID.randomUUID()).post(post).parentComment(c1).depth(2).build();
        Comment c3 = Comment.builder().id(UUID.randomUUID()).post(post).parentComment(c2).depth(3).build();
        Comment c4 = Comment.builder().id(UUID.randomUUID()).post(post).parentComment(c3).depth(4).build();
        Comment c5 = Comment.builder().id(UUID.randomUUID()).post(post).parentComment(c4).depth(5).build();

        when(userRepository.findByUserNameIgnoreCase("testuser")).thenReturn(Optional.of(author));
        when(rateLimiter.allow(author.getId())).thenReturn(true);
        when(postRepository.findById(post.getId())).thenReturn(Optional.of(post));
        when(commentRepository.findById(c5.getId())).thenReturn(Optional.of(c5));

        ArgumentCaptor<Comment> captor = ArgumentCaptor.forClass(Comment.class);
        when(commentRepository.save(captor.capture())).thenAnswer(invocation -> {
            Comment c = invocation.getArgument(0);
            c.setId(UUID.randomUUID());
            c.setCreatedAt(Instant.now());
            return c;
        });

        CommentCreateRequest request = new CommentCreateRequest("Reply beyond max depth", c5.getId());
        CommentResponse response = commentService.createComment(post.getId(), request, "testuser");

        assertEquals(5, response.depth());
        assertEquals(5, captor.getValue().getDepth());
        // Reparented to parent's parent (c4 at depth 4) per B11
        assertEquals(c4.getId(), captor.getValue().getParentComment().getId());
    }

    @Test
    void deleteComment_NonOwner_ThrowsAccessDeniedException() {
        User nonOwner = User.builder().id(UUID.randomUUID()).userName("otheruser").build();
        Comment comment = Comment.builder()
                .id(UUID.randomUUID())
                .post(post)
                .author(author)
                .build();

        when(commentRepository.findById(comment.getId())).thenReturn(Optional.of(comment));
        when(userRepository.findByUserNameIgnoreCase("otheruser")).thenReturn(Optional.of(nonOwner));

        assertThrows(AccessDeniedException.class, () ->
                commentService.deleteComment(post.getId(), comment.getId(), "otheruser"));

        verify(commentRepository, never()).delete(any());
    }

    @Test
    void deleteComment_MismatchedPostId_ThrowsCommentNotFoundException() {
        Comment comment = Comment.builder()
                .id(UUID.randomUUID())
                .post(post)
                .author(author)
                .build();

        when(commentRepository.findById(comment.getId())).thenReturn(Optional.of(comment));

        UUID differentPostId = UUID.randomUUID();
        assertThrows(CommentNotFoundException.class, () ->
                commentService.deleteComment(differentPostId, comment.getId(), "testuser"));

        verify(commentRepository, never()).delete(any());
    }

    @Test
    void deleteComment_Owner_Success() {
        Comment comment = Comment.builder()
                .id(UUID.randomUUID())
                .post(post)
                .author(author)
                .build();

        when(commentRepository.findById(comment.getId())).thenReturn(Optional.of(comment));
        when(userRepository.findByUserNameIgnoreCase("testuser")).thenReturn(Optional.of(author));
        when(commentRepository.countSubtree(comment.getId())).thenReturn(4);

        commentService.deleteComment(post.getId(), comment.getId(), "testuser");

        verify(commentRepository, times(1)).delete(comment);
        ArgumentCaptor<CommentDomainEvent> captor = ArgumentCaptor.forClass(CommentDomainEvent.class);
        verify(eventPublisher, times(1)).publishEvent(captor.capture());
        assertEquals(4, captor.getValue().delta());
    }

    @Test
    void getReplies_MismatchedPostId_ThrowsCommentNotFoundException() {
        Comment parent = Comment.builder()
                .id(UUID.randomUUID())
                .post(post)
                .author(author)
                .build();

        when(commentRepository.findById(parent.getId())).thenReturn(Optional.of(parent));

        UUID differentPostId = UUID.randomUUID();
        assertThrows(CommentNotFoundException.class, () ->
                commentService.getReplies(differentPostId, parent.getId()));
    }

    @Test
    void getRootComments_ReturnsPagedResponseWithReplyCounts() {
        Comment root = Comment.builder()
                .id(UUID.randomUUID())
                .content("Root comment")
                .author(author)
                .post(post)
                .depth(0)
                .createdAt(Instant.now())
                .build();

        PageRequest pageRequest = PageRequest.of(0, 10);
        when(commentRepository.findRootCommentsByPostId(post.getId(), pageRequest))
                .thenReturn(new PageImpl<>(List.of(root), pageRequest, 1));
        List<Object[]> counts = Collections.singletonList(new Object[]{root.getId(), 3L});
        when(commentRepository.countRepliesByParentIds(List.of(root.getId())))
                .thenReturn(counts);

        PagedResponse<CommentResponse> pagedResponse = commentService.getRootComments(post.getId(), pageRequest);

        assertNotNull(pagedResponse);
        assertEquals(1, pagedResponse.content().size());
        assertEquals(3, pagedResponse.content().get(0).replyCount());
        assertEquals(1, pagedResponse.totalElements());
    }
}
