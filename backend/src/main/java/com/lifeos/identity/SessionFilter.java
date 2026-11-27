package com.lifeos.identity;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

public class SessionFilter extends OncePerRequestFilter {
  private final SessionService sessions;

  public SessionFilter(SessionService sessions) {
    this.sessions = sessions;
  }

  public static String token(HttpServletRequest request) {
    if (request.getCookies() != null)
      for (var cookie : request.getCookies())
        if (cookie.getName().equals("LIFEOS_SESSION")) return cookie.getValue();
    return null;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    try {
      sessions
          .resolve(token(request))
          .ifPresent(id ->
              SecurityContextHolder.getContext()
                  .setAuthentication(
                      new UsernamePasswordAuthenticationToken(
                          id.toString(), null, List.of(new SimpleGrantedAuthority("ROLE_USER")))));
    } catch (org.springframework.dao.DataAccessException e) {
      response.setStatus(503);
      response.setContentType("application/problem+json");
      response
          .getWriter()
          .write("{\"detail\":\"Storage is temporarily unavailable\",\"status\":503}");
      return;
    }
    chain.doFilter(request, response);
  }
}
