package com.example.exposeit.Comment.Controller;

import com.example.exposeit.Comment.DTO.CommentCreateRequest;
import com.example.exposeit.Comment.DTO.CommentResponse;
import com.example.exposeit.Comment.Service.CommentService;
import com.example.exposeit.Global.DTO.PagedResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/posts/{postId}/comments")
@RequiredArgsConstructor
public class CommentController {
    private final CommentService commentService;

    @PostMapping
    public ResponseEntity<CommentResponse> create(
            @PathVariable UUID postId,
            @RequestBody @Valid CommentCreateRequest request,
            Principal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(commentService.createComment(postId, request, principal.getName()));
    }

    @GetMapping
    public ResponseEntity<PagedResponse<CommentResponse>> getRoots(
            @PathVariable UUID postId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(commentService.getRootComments(postId, PageRequest.of(page, size)));
    }

    @GetMapping("/{commentId}/replies")
    public ResponseEntity<List<CommentResponse>> getReplies(
            @PathVariable UUID postId,
            @PathVariable UUID commentId
    ) {
        return ResponseEntity.ok(commentService.getReplies(postId, commentId));
    }

    @DeleteMapping("/{commentId}")
    public ResponseEntity<Void> delete(
            @PathVariable UUID postId,
            @PathVariable UUID commentId,
            Principal principal
    ) {
        commentService.deleteComment(postId, commentId, principal.getName());
        return ResponseEntity.noContent().build();
    }
}
