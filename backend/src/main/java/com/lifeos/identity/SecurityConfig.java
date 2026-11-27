package com.lifeos.identity;

import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.csrf.*;
import org.springframework.web.cors.*;

@Configuration
public class SecurityConfig {
  @Bean
  org.springframework.security.core.userdetails.UserDetailsService noPasswordEndpoints() {
    return name -> {
      throw new org.springframework.security.core.userdetails.UsernameNotFoundException(
          "Use the LIFEOS authentication API");
    };
  }

  @Bean
  PasswordEncoder encoder() {
    return new BCryptPasswordEncoder(12);
  }

  @Bean
  CookieCsrfTokenRepository csrfRepository(@Value("${lifeos.secure-cookie}") boolean secure) {
    var csrf = CookieCsrfTokenRepository.withHttpOnlyFalse();
    csrf.setCookieCustomizer(c -> c.sameSite("Lax").secure(secure).path("/"));
    return csrf;
  }

  @Bean
  SecurityFilterChain security(
      HttpSecurity http,
      SessionService sessions,
      CookieCsrfTokenRepository csrf,
      @Value("${lifeos.frontend-url}") String frontend)
      throws Exception {
    // Restoring a DB token is not a new login. Rotate CSRF explicitly at real login/logout instead.
    var restoredSession =
        new org.springframework.security.web.authentication.session
            .NullAuthenticatedSessionStrategy();
    http.sessionManagement(s ->
            s.sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                .sessionAuthenticationStrategy(restoredSession))
        .csrf(c ->
            c.csrfTokenRepository(csrf)
                .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler())
                .sessionAuthenticationStrategy(restoredSession))
        .cors(c ->
            c.configurationSource(request -> {
              var config = new CorsConfiguration();
              config.setAllowedOrigins(List.of(frontend));
              config.setAllowCredentials(true);
              config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
              config.setAllowedHeaders(List.of("Content-Type", "X-XSRF-TOKEN"));
              return config;
            }))
        .authorizeHttpRequests(a ->
            a.requestMatchers(
                    "/api/auth/csrf",
                    "/api/auth/register",
                    "/api/auth/login",
                    "/actuator/health",
                    "/actuator/health/**")
                .permitAll()
                .anyRequest()
                .authenticated())
        .exceptionHandling(e ->
            e.authenticationEntryPoint(
                    (req, res, ex) -> {
                      res.setStatus(401);
                      res.setContentType("application/problem+json");
                      res.getWriter()
                          .write("{\"detail\":\"Please sign in to continue\",\"status\":401}");
                    })
                .accessDeniedHandler((req, res, ex) -> {
                  res.setStatus(403);
                  res.setContentType("application/problem+json");
                  res.getWriter()
                      .write(
                          "{\"detail\":\"Request verification failed. Refresh and"
                              + " retry\",\"status\":403}");
                }))
        .headers(h ->
            h.contentSecurityPolicy(c ->
                    c.policyDirectives(
                        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';"
                            + " object-src 'none'; base-uri 'self'; frame-ancestors 'none'"))
                .referrerPolicy(r ->
                    r.policy(
                        org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter
                            .ReferrerPolicy.NO_REFERRER)))
        .addFilterBefore(new SessionFilter(sessions), UsernamePasswordAuthenticationFilter.class);
    return http.build();
  }
}
