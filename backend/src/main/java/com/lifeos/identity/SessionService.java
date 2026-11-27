package com.lifeos.identity;

import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class SessionService {
  private final JdbcTemplate db;
  private final Clock clock;
  private final int days;

  public SessionService(JdbcTemplate db, Clock clock, @Value("${lifeos.session-days}") int days) {
    this.db = db;
    this.clock = clock;
    this.days = days;
  }

  public String create(UUID user) {
    byte[] bytes = new byte[32];
    new SecureRandom().nextBytes(bytes);
    String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    db.update("delete from auth_sessions where expires_at < now()");
    db.update(
        "insert into auth_sessions(token_hash,user_id,expires_at) values (?,?,?)",
        hash(token),
        user,
        java.sql.Timestamp.from(clock.instant().plus(Duration.ofDays(days))));
    return token;
  }

  public Optional<UUID> resolve(String token) {
    if (token == null || token.length() != 43) return Optional.empty();
    return db
        .query(
            "select user_id from auth_sessions where token_hash=? and expires_at>now()",
            (rs, n) -> rs.getObject(1, UUID.class),
            hash(token))
        .stream()
        .findFirst();
  }

  public void delete(String token) {
    if (token != null) db.update("delete from auth_sessions where token_hash=?", hash(token));
  }

  public static String hash(String value) {
    try {
      return HexFormat.of()
          .formatHex(
              MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }
}
