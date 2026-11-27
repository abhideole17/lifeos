package com.lifeos.profile;

import com.lifeos.common.*;
import com.lifeos.identity.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/profile")
public class ProfileController {
  private final AuthService auth;
  private final UserRepository users;
  private final JdbcTemplate db;
  private final AuthRateLimiter limits;

  public ProfileController(
      AuthService auth, UserRepository users, JdbcTemplate db, AuthRateLimiter limits) {
    this.auth = auth;
    this.users = users;
    this.db = db;
    this.limits = limits;
  }

  public record Input(
      @NotBlank @Size(max = 80) String name,
      @NotBlank String timezone,
      @NotBlank String currency,
      @NotBlank String theme) {}

  public record Delete(@NotBlank String password) {}

  @PutMapping
  @Transactional
  AuthService.View update(@Valid @RequestBody Input in) {
    var u = auth.require(CurrentUser.id());
    u.name = in.name().strip();
    u.timezone = Rules.zone(in.timezone());
    u.currency = Rules.currency(in.currency());
    Rules.choice(in.theme(), "light", "dark", "system");
    u.theme = in.theme();
    return AuthService.View.of(users.save(u));
  }

  @DeleteMapping
  @Transactional
  void delete(@Valid @RequestBody Delete in) {
    var u = auth.require(CurrentUser.id());
    limits.check("delete:" + u.id);
    auth.verify(u, in.password());
    users.delete(u);
  }

  @GetMapping("/export")
  @Transactional(readOnly = true)
  Map<String, Object> export() {
    UUID user = CurrentUser.id();
    var out = new LinkedHashMap<String, Object>();
    out.put("profile", AuthService.View.of(auth.require(user)));
    // Identifiers are compile-time constants; user values are always bound parameters.
    for (String table :
        List.of(
            "categories",
            "accounts",
            "transactions",
            "ledger_entries",
            "activities",
            "activity_segments",
            "budgets",
            "goals",
            "goal_progress"))
      out.put(table, db.queryForList("select * from " + table + " where user_id=?", user));
    return out;
  }
}
