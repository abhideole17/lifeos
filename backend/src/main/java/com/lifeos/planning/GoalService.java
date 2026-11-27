package com.lifeos.planning;

import com.lifeos.common.*;
import com.lifeos.identity.UserRepository;
import jakarta.validation.constraints.*;
import java.math.*;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class GoalService {
  private final GoalRepository goals;
  private final UserRepository users;
  private final JdbcTemplate db;

  public GoalService(GoalRepository goals, UserRepository users, JdbcTemplate db) {
    this.goals = goals;
    this.users = users;
    this.db = db;
  }

  public record Input(
      @NotBlank @Size(max = 120) String name,
      @Size(max = 2000) String description,
      @NotBlank String type,
      @NotNull @DecimalMin("0.01") @Digits(integer = 17, fraction = 2) BigDecimal target,
      @NotBlank @Size(max = 30) String unit,
      @NotNull LocalDate startDate,
      @NotNull LocalDate targetDate,
      @NotBlank String status) {}

  public record Progress(
      @NotNull @DecimalMin("0") @Digits(integer = 17, fraction = 2) BigDecimal value,
      @Size(max = 500) String note) {}

  public record View(
      UUID id,
      String name,
      String description,
      String type,
      BigDecimal target,
      BigDecimal progress,
      String unit,
      LocalDate startDate,
      LocalDate targetDate,
      String status) {
    static View of(Goal g) {
      return new View(
          g.id,
          g.name,
          g.description,
          g.type,
          g.target,
          g.progress,
          g.unit,
          g.startDate,
          g.targetDate,
          g.status);
    }
  }

  public List<View> list(UUID user) {
    return goals.findAllByUserId(user).stream()
        .map(View::of)
        .sorted(Comparator.comparing(View::targetDate))
        .toList();
  }

  public Goal require(UUID user, UUID id) {
    return goals.findByIdAndUserId(id, user).orElseThrow(ApiException::missing);
  }

  @Transactional
  public View save(UUID user, UUID id, Input in) {
    users.lockById(user).orElseThrow(ApiException::missing);
    Rules.dates(in.startDate(), in.targetDate());
    Rules.money(in.target());
    Rules.choice(in.type(), "PERSONAL", "FINANCIAL", "PRODUCTIVITY");
    Rules.choice(in.status(), "ACTIVE", "COMPLETED", "ARCHIVED");
    Goal g = id == null ? new Goal() : require(user, id);
    g.id = id == null ? UUID.randomUUID() : id;
    g.userId = user;
    g.name = in.name().strip();
    g.description = in.description() == null ? "" : in.description();
    g.type = in.type();
    g.target = in.target();
    g.unit = in.unit();
    g.startDate = in.startDate();
    g.targetDate = in.targetDate();
    g.status = in.status();
    if (id == null) g.progress = BigDecimal.ZERO;
    return View.of(goals.save(g));
  }

  @Transactional
  public View progress(UUID user, UUID id, Progress in) {
    users.lockById(user).orElseThrow(ApiException::missing);
    Goal g = require(user, id);
    g.progress = in.value();
    if (g.progress.compareTo(g.target) >= 0) g.status = "COMPLETED";
    else if (g.status.equals("COMPLETED")) g.status = "ACTIVE";
    db.update(
        "insert into goal_progress(id,user_id,goal_id,value,note) values(?,?,?,?,?)",
        UUID.randomUUID(),
        user,
        id,
        in.value(),
        in.note() == null ? "" : in.note());
    return View.of(goals.save(g));
  }

  public List<Map<String, Object>> history(UUID user, UUID id) {
    require(user, id);
    return db.queryForList(
        "select id,value,note,recorded_at from goal_progress where user_id=? and goal_id=? order by"
            + " recorded_at desc limit 100",
        user,
        id);
  }

  @Transactional
  public void delete(UUID user, UUID id) {
    goals.delete(require(user, id));
    goals.flush();
  }
}
