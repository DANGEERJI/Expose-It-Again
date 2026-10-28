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

    private Cookie createTokenCookie(String name, String value, int maxAge) {
        Cookie cookie = new Cookie(name, value);
        cookie.setHttpOnly(true);
        cookie.setPath("/");
        cookie.setMaxAge(maxAge);
        return cookie;
    }

    private void attachCookies(HttpServletResponse response, String accessToken, String refreshToken) {
        Cookie jwtCookie = createTokenCookie("access_token", accessToken, (int) (JwtExpiration / 1000));
        response.addCookie(jwtCookie);

        Cookie refreshCookie = createTokenCookie("refresh_token", refreshToken, (int) (RefreshExpiration / 1000));
        response.addCookie(refreshCookie);
    }

    public void clearCookies(HttpServletResponse response) {
        Cookie jwtCookie = createTokenCookie("access_token", null, 0);
        response.addCookie(jwtCookie);

        Cookie refreshCookie = createTokenCookie("refresh_token", null, 0);
        response.addCookie(refreshCookie);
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

        Cookie jwtCookie = createTokenCookie("access_token", newAccessToken, (int) (JwtExpiration / 1000));
        response.addCookie(jwtCookie);
    }

    public void logout(String refreshToken, HttpServletResponse response) {
        if (refreshToken != null && !refreshToken.isBlank()) {
            refreshTokenService.deleteByToken(refreshToken);
        }
        clearCookies(response);
    }
}