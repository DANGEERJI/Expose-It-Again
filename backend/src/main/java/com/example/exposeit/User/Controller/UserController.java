package com.example.exposeit.User.Controller;

import com.example.exposeit.Global.DTO.PagedResponse;
import com.example.exposeit.Global.Exception.BadRequestException;
import com.example.exposeit.Post.DTO.PostResponse;
import com.example.exposeit.User.DTO.UserProfileResponse;
import com.example.exposeit.User.Service.UserService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;

@Validated
@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {
    private final UserService userService;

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

    @GetMapping("/{userName}")
    public ResponseEntity<UserProfileResponse> getUserProfile(@PathVariable String userName) {
        return ResponseEntity.ok(userService.getUserProfile(userName));
    }

    @GetMapping("/{userName}/posts")
    public ResponseEntity<PagedResponse<PostResponse>> getUserPosts(
            @PathVariable String userName,
            @RequestParam(defaultValue = "0") @Min(value = 0, message = "page must be greater than or equal to 0") int page,
            @RequestParam(defaultValue = "20") @Min(value = 1, message = "size must be at least 1") @Max(value = 50, message = "size must be at most 50") int size,
            Principal principal
    ) {
        validatePagination(page, size);
        String callerUsername = principal != null ? principal.getName() : null;
        return ResponseEntity.ok(userService.getUserPosts(userName, page, size, callerUsername));
    }
}

