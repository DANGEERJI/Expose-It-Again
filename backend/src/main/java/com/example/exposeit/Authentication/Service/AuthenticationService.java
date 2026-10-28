package com.example.exposeit.Authentication.Service;

import com.example.exposeit.Authentication.DTO.AuthRegister;
import com.example.exposeit.Authentication.DTO.AuthRequest;
import com.example.exposeit.Authentication.Entity.RefreshToken;
import com.example.exposeit.Authentication.Exception.InvalidRefreshTokenException;
import com.example.exposeit.Authentication.Exception.UserAlreadyExistsException;
import com.example.exposeit.User.Entity.User;
import com.example.exposeit.User.Repository.UserRepository;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AuthenticationService {
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JWTService jwtService;
    private final RefreshTokenService refreshTokenService;
    private final AuthenticationManager authenticationManager;

    @Value("${application.security.jwt-expiration}")
    private Long JwtExpiration;
    @Value("${application.security.refresh-expiration}")
    private Long RefreshExpiration;

    @Value("${application.security.cookie-secure:false}")
    private boolean cookieSecure;

    private org.springframework.http.ResponseCookie createTokenCookie(String name, String value, long maxAgeSeconds) {
        return org.springframework.http.ResponseCookie.from(name, value != null ? value : "")
                .httpOnly(true)
                .secure(cookieSecure)
                .path("/")
                .maxAge(maxAgeSeconds)
                .sameSite("Lax")
                .build();
    }

    private void attachCookies(HttpServletResponse response, String accessToken, String refreshToken) {
        org.springframework.http.ResponseCookie jwtCookie = createTokenCookie("access_token", accessToken, JwtExpiration / 1000);
        response.addHeader(org.springframework.http.HttpHeaders.SET_COOKIE, jwtCookie.toString());

        org.springframework.http.ResponseCookie refreshCookie = createTokenCookie("refresh_token", refreshToken, RefreshExpiration / 1000);
        response.addHeader(org.springframework.http.HttpHeaders.SET_COOKIE, refreshCookie.toString());
    }

    public void clearCookies(HttpServletResponse response) {
        org.springframework.http.ResponseCookie jwtCookie = createTokenCookie("access_token", "", 0);
        response.addHeader(org.springframework.http.HttpHeaders.SET_COOKIE, jwtCookie.toString());

        org.springframework.http.ResponseCookie refreshCookie = createTokenCookie("refresh_token", "", 0);
        response.addHeader(org.springframework.http.HttpHeaders.SET_COOKIE, refreshCookie.toString());
    }

    public void register(AuthRegister request) {
        String trimmedUsername = request.getUserName().trim();
        String lowerEmail = request.getEmail().trim().toLowerCase();

        if (userRepository.existsByUserNameIgnoreCase(trimmedUsername)) {
            throw new UserAlreadyExistsException("Username is already taken!");
        }

        if (userRepository.existsByEmailIgnoreCase(lowerEmail)) {
            throw new UserAlreadyExistsException("Email is already taken!");
        }

        User user = User.builder()
                .userName(trimmedUsername)
                .email(lowerEmail)
                .password(passwordEncoder.encode(request.getPassword()))
                .build();

        try {
            userRepository.save(user);
        } catch (DataIntegrityViolationException e) {
            throw new UserAlreadyExistsException("User with this username or email already exists!");
        }
    }

    public User login(AuthRequest request, HttpServletResponse response) {
        String trimmedUsername = request.getUserName().trim();
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        trimmedUsername,
                        request.getPassword()
                )
        );

        User user = userRepository.findByUserNameIgnoreCase(trimmedUsername)
                .orElseThrow(() -> new UsernameNotFoundException("Username does not exist!"));

        String jwtToken = jwtService.generateToken(user);
        String refreshToken = refreshTokenService.createRefreshToken(user.getUsername()).getToken();

        attachCookies(response, jwtToken, refreshToken);
        return user;
    }

    public void refreshToken(String refreshToken, HttpServletResponse response) {
        if (refreshToken == null || refreshToken.isBlank()) {
            throw new InvalidRefreshTokenException("Refresh Token not found!");
        }

        RefreshToken validToken = refreshTokenService.findByToken(refreshToken)
                .orElseThrow(() -> new InvalidRefreshTokenException("Refresh Token not found!"));

        refreshTokenService.verifyExpiration(validToken);

        User user = validToken.getUser();
        String newAccessToken = jwtService.generateToken(user);

        org.springframework.http.ResponseCookie jwtCookie = createTokenCookie("access_token", newAccessToken, JwtExpiration / 1000);
        response.addHeader(org.springframework.http.HttpHeaders.SET_COOKIE, jwtCookie.toString());
    }

    public void logout(String refreshToken, HttpServletResponse response) {
        if (refreshToken != null && !refreshToken.isBlank()) {
            refreshTokenService.deleteByToken(refreshToken);
        }
        clearCookies(response);
    }

    public User getUserByUsername(String username) {
        return userRepository.findByUserNameIgnoreCase(username)
                .orElseThrow(() -> new UsernameNotFoundException("User not found: " + username));
    }
}