package com.example.exposeit.Authentication.Controller;

import com.example.exposeit.Authentication.DTO.AuthRegister;
import com.example.exposeit.Authentication.DTO.AuthRequest;
import com.example.exposeit.Authentication.DTO.LoginResponse;
import com.example.exposeit.Authentication.DTO.MessageResponse;
import com.example.exposeit.Authentication.Service.AuthenticationService;
import com.example.exposeit.User.Entity.User;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "http://localhost:3000", allowCredentials = "true")
@RequiredArgsConstructor
public class AuthController {
    private final AuthenticationService authenticationService;

    @PostMapping("/register")
    public ResponseEntity<MessageResponse> registerUser(@Valid @RequestBody AuthRegister request) {
        authenticationService.register(request);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(new MessageResponse("Registration Successful!"));
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> loginUser(@Valid @RequestBody AuthRequest request, HttpServletResponse response) {
        User user = authenticationService.login(request, response);
        return ResponseEntity
                .status(HttpStatus.OK)
                .body(new LoginResponse(user.getUsername(), user.getRole().name()));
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

