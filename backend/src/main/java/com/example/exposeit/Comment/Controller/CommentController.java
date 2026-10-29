package com.example.exposeit.Comment.Controller;

import com.example.exposeit.Comment.DTO.CommentCreateRequest;
import com.example.exposeit.Comment.DTO.CommentResponse;
import com.example.exposeit.Comment.Service.CommentService;
import com.example.exposeit.Global.DTO.PagedResponse;
import com.example.exposeit.Global.Exception.BadRequestException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

@Validated
@RestController
@RequestMapping("/api/posts/{postId}/comments")
@RequiredArgsConstructor
public class CommentController {
    private final CommentService commentService;

    private void validatePagination(int page, int size) {
        if (page < 0) {
            throw new BadRequestException("page must be greater than or equal to 0");
        }
        if (size < 1 || size > 50) {
            throw new BadRequestException("size must be between 1 and 50");
        }
        if ((long) (page + 1) * size > 10000) {
            throw new BadRequestException("Pagination window (page + 1) * size cannot exceed 10,000");
        }
    }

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
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "page must be greater than or equal to 0") int page,
            @RequestParam(defaultValue = "20") @Min(value = 1, message = "size must be at least 1") @Max(value = 50, message = "size must be at most 50") int size
    ) {
        validatePagination(page, size);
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
