package com.example.exposeit.Authentication.Controller;

import com.example.exposeit.Authentication.DTO.AuthRegister;
import com.example.exposeit.Authentication.DTO.AuthRequest;
import com.example.exposeit.Authentication.DTO.LoginResponse;
import com.example.exposeit.Authentication.DTO.MessageResponse;
import com.example.exposeit.Authentication.Service.AuthenticationService;
import com.example.exposeit.Comment.Exception.RateLimitExceededException;
import com.example.exposeit.Global.RateLimit.RateLimiter;
import com.example.exposeit.User.Entity.User;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {
    private final AuthenticationService authenticationService;
    private final RateLimiter rateLimiter;

    private String getClientIp(HttpServletRequest request) {
        String xf = request.getHeader("X-Forwarded-For");
        if (xf != null && !xf.isBlank()) {
            return xf.split(",")[0].trim();
        }
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
    }

    @PostMapping("/register")
    public ResponseEntity<MessageResponse> registerUser(
            @Valid @RequestBody AuthRegister request,
            HttpServletRequest servletRequest
    ) {
        String ip = getClientIp(servletRequest);
        RateLimiter.RateLimitResult limit = rateLimiter.checkLimit("ratelimit:register:" + ip, 10, Duration.ofMinutes(15));
        if (!limit.allowed()) {
            throw new RateLimitExceededException("Too many registration attempts. Please try again later.", limit.retryAfterSeconds());
        }

        authenticationService.register(request);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(new MessageResponse("Registration Successful!"));
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> loginUser(
            @Valid @RequestBody AuthRequest request,
            HttpServletRequest servletRequest,
            HttpServletResponse response
    ) {
        String ip = getClientIp(servletRequest);
        String username = request.getUserName() != null ? request.getUserName().trim().toLowerCase() : "unknown";
        RateLimiter.RateLimitResult limit = rateLimiter.checkLimit("ratelimit:login:" + ip + ":" + username, 10, Duration.ofMinutes(15));
        if (!limit.allowed()) {
            throw new RateLimitExceededException("Too many login attempts. Please try again later.", limit.retryAfterSeconds());
        }

        User user = authenticationService.login(request, response);
        return ResponseEntity
                .status(HttpStatus.OK)
                .body(new LoginResponse(user.getUsername(), user.getRole().name()));
    }

    @GetMapping("/me")
    public ResponseEntity<LoginResponse> getCurrentUser(java.security.Principal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        User user = authenticationService.getUserByUsername(principal.getName());
        return ResponseEntity.ok(new LoginResponse(user.getUsername(), user.getRole().name()));
    }

    @PostMapping("/refresh")
    public ResponseEntity<MessageResponse> refreshToken(
            @CookieValue(name = "refresh_token", required = false) String refreshToken,
            HttpServletResponse response
    ) {
        authenticationService.refreshToken(refreshToken, response);
        return ResponseEntity
                .status(HttpStatus.OK)
                .body(new MessageResponse("Refreshed"));
    }

    @PostMapping("/logout")
    public ResponseEntity<MessageResponse> logout(
            @CookieValue(name = "refresh_token", required = false) String refreshToken,
            HttpServletResponse response
    ) {
        authenticationService.logout(refreshToken, response);
        return ResponseEntity
                .status(HttpStatus.OK)
                .body(new MessageResponse("Success!"));
    }
}

