package com.lifeos.identity;

import com.lifeos.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class AuthRateLimiter {
  private final JdbcTemplate db;

  public AuthRateLimiter(JdbcTemplate db) {
    this.db = db;
  }

  @org.springframework.transaction.annotation.Transactional(
      propagation = org.springframework.transaction.annotation.Propagation.REQUIRES_NEW)
  public void check(String address) {
    Integer attempts =
        db.queryForObject(
            """
            insert into auth_attempts(key_hash,window_start,attempts) values (?,now(),1)
            on conflict(key_hash) do update set
            attempts=case when auth_attempts.window_start<now()-interval '15 minutes' then 1 else auth_attempts.attempts+1 end,
            window_start=case when auth_attempts.window_start<now()-interval '15 minutes' then now() else auth_attempts.window_start end
            returning attempts
            """,
            Integer.class,
            SessionService.hash(address));
    if (attempts != null && attempts > 30)
      throw new ApiException(
          HttpStatus.TOO_MANY_REQUESTS, "Too many sign-in attempts. Try again in 15 minutes");
  }
}
