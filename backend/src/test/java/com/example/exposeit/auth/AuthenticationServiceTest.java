package com.example.exposeit.auth;

import com.example.exposeit.Authentication.DTO.AuthRegister;
import com.example.exposeit.Authentication.DTO.AuthRequest;
import com.example.exposeit.Authentication.Entity.RefreshToken;
import com.example.exposeit.Authentication.Service.AuthenticationService;
import com.example.exposeit.Authentication.Service.JWTService;
import com.example.exposeit.Authentication.Service.RefreshTokenService;
import com.example.exposeit.User.Entity.User;
import com.example.exposeit.User.Repository.UserRepository;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthenticationServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JWTService jwtService;

    @Mock
    private RefreshTokenService refreshTokenService;

    @Mock
    private AuthenticationManager authenticationManager;

    @Mock
    private HttpServletResponse response;

    @InjectMocks
    private AuthenticationService authenticationService;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(authenticationService, "JwtExpiration", 900000);
        ReflectionTestUtils.setField(authenticationService, "RefreshExpiration", 1296000000);
    }

    @Test
    void register_Success() {
        when(userRepository.findByUserName("newuser")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("new@example.com")).thenReturn(Optional.empty());
        when(passwordEncoder.encode("secret")).thenReturn("encodedSecret");

        AuthRegister request = new AuthRegister("newuser", "new@example.com", "secret");
        assertDoesNotThrow(() -> authenticationService.register(request));

        verify(userRepository, times(1)).save(any(User.class));
    }

    @Test
    void register_DuplicateUsername_ThrowsRuntimeException() {
        when(userRepository.findByUserName("existinguser")).thenReturn(Optional.of(new User()));

        AuthRegister request = new AuthRegister("existinguser", "new@example.com", "secret");
        RuntimeException ex = assertThrows(RuntimeException.class, () -> authenticationService.register(request));

        assertEquals("Username is already taken!", ex.getMessage());
        verify(userRepository, never()).save(any());
    }

    @Test
    void login_Success() {
        User user = User.builder()
                .id(UUID.randomUUID())
                .userName("loginuser")
                .email("login@example.com")
                .password("encoded")
                .build();

        when(userRepository.findByUserName("loginuser")).thenReturn(Optional.of(user));
        when(jwtService.generateToken(user)).thenReturn("mockJwtToken");

        RefreshToken mockRefreshToken = RefreshToken.builder().token("mockRefreshToken").build();
        when(refreshTokenService.createRefreshToken("loginuser")).thenReturn(mockRefreshToken);

        AuthRequest request = new AuthRequest("loginuser", "secret");
        assertDoesNotThrow(() -> authenticationService.login(request, response));

        verify(response, times(2)).addCookie(any());
    }
}
