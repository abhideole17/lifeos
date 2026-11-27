package com.lifeos.identity;

import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import java.time.Duration;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
  private final AuthService auth;
  private final SessionService sessions;
  private final AuthRateLimiter limiter;
  private final boolean secure;
  private final int days;
  private final org.springframework.security.web.csrf.CookieCsrfTokenRepository csrf;

  public AuthController(
      AuthService auth,
      SessionService sessions,
      AuthRateLimiter limiter,
      org.springframework.security.web.csrf.CookieCsrfTokenRepository csrf,
      @Value("${lifeos.secure-cookie}") boolean secure,
      @Value("${lifeos.session-days}") int days) {
    this.auth = auth;
    this.sessions = sessions;
    this.limiter = limiter;
    this.csrf = csrf;
    this.secure = secure;
    this.days = days;
  }

  @GetMapping("/csrf")
  Map<String, String> csrf(CsrfToken token) {
    return Map.of("token", token.getToken());
  }

  @GetMapping("/me")
  AuthService.View me() {
    return AuthService.View.of(auth.require(CurrentUser.id()));
  }

  @PostMapping("/register")
  ResponseEntity<AuthService.View> register(
      @Valid @RequestBody AuthService.Register in,
      HttpServletRequest req,
      HttpServletResponse res) {
    limiter.check(req.getRemoteAddr());
    return signedIn(auth.register(in), req, res);
  }

  @PostMapping("/login")
  ResponseEntity<AuthService.View> login(
      @Valid @RequestBody AuthService.Login in, HttpServletRequest req, HttpServletResponse res) {
    limiter.check(req.getRemoteAddr());
    return signedIn(auth.login(in), req, res);
  }

  @PostMapping("/logout")
  ResponseEntity<Void> logout(HttpServletRequest req, HttpServletResponse res) {
    sessions.delete(SessionFilter.token(req));
    rotateCsrf(req, res);
    return ResponseEntity.noContent()
        .header(HttpHeaders.SET_COOKIE, cookie("", Duration.ZERO))
        .build();
  }

  private ResponseEntity<AuthService.View> signedIn(
      User user, HttpServletRequest req, HttpServletResponse res) {
    sessions.delete(SessionFilter.token(req));
    String token = sessions.create(user.id);
    rotateCsrf(req, res);
    return ResponseEntity.ok()
        .header(HttpHeaders.SET_COOKIE, cookie(token, Duration.ofDays(days)))
        .body(AuthService.View.of(user));
  }

  private void rotateCsrf(HttpServletRequest req, HttpServletResponse res) {
    csrf.saveToken(csrf.generateToken(req), req, res);
  }

  private String cookie(String token, Duration age) {
    return ResponseCookie.from("LIFEOS_SESSION", token)
        .httpOnly(true)
        .secure(secure)
        .sameSite("Lax")
        .path("/")
        .maxAge(age)
        .build()
        .toString();
  }
}
