package com.lifeos.time;

import com.lifeos.catalog.CatalogService;
import com.lifeos.common.*;
import com.lifeos.identity.*;
import com.lifeos.planning.GoalRepository;
import jakarta.validation.constraints.*;
import java.sql.Timestamp;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TimeService {
  private final ActivityRepository activities;
  private final UserRepository users;
  private final CatalogService catalog;
  private final GoalRepository goals;
  private final JdbcTemplate db;
  private final Clock clock;

  public TimeService(
      ActivityRepository activities,
      UserRepository users,
      CatalogService catalog,
      GoalRepository goals,
      JdbcTemplate db,
      Clock clock) {
    this.activities = activities;
    this.users = users;
    this.catalog = catalog;
    this.goals = goals;
    this.db = db;
    this.clock = clock;
  }

  public record Input(
      @NotBlank @Size(max = 160) String description,
      @NotNull UUID categoryId,
      UUID goalId,
      @Size(max = 2000) String notes,
      Instant startedAt,
      Instant endedAt) {}

  public record View(
      UUID id,
      String description,
      UUID categoryId,
      String category,
      String color,
      UUID goalId,
      String notes,
      String status,
      Instant startedAt,
      Instant endedAt,
      long seconds,
      Instant serverTime) {}

  private void lock(UUID user) {
    users.lockById(user).orElseThrow(ApiException::missing);
  }

  private Activity require(UUID user, UUID id) {
    return activities.findByIdAndUserId(id, user).orElseThrow(ApiException::missing);
  }

  private void fill(Activity a, UUID user, Input in) {
    catalog.require(in.categoryId(), user, "TIME");
    if (in.goalId() != null)
      goals.findByIdAndUserId(in.goalId(), user).orElseThrow(ApiException::missing);
    a.userId = user;
    a.description = in.description().strip();
    a.categoryId = in.categoryId();
    a.goalId = in.goalId();
    a.notes = in.notes() == null ? "" : in.notes();
  }

  @Transactional
  public View start(UUID user, Input in) {
    lock(user);
    Activity a = new Activity();
    a.id = UUID.randomUUID();
    a.status = "RUNNING";
    fill(a, user, in);
    activities.saveAndFlush(a);
    segment(user, a.id, clock.instant(), null);
    return view(user, a.id);
  }

  @Transactional
  public View manual(UUID user, UUID id, Input in) {
    lock(user);
    Activity a = id == null ? new Activity() : require(user, id);
    if (id != null && !a.status.equals("COMPLETED"))
      throw ApiException.conflict("Stop the active timer before correcting its interval");
    if (id != null && in.startedAt() == null && in.endedAt() == null) {
      fill(a, user, in);
      activities.saveAndFlush(a);
      return view(user, id);
    }
    if (in.startedAt() == null
        || in.endedAt() == null
        || !in.endedAt().isAfter(in.startedAt())
        || in.endedAt().isAfter(clock.instant())
        || in.startedAt().isBefore(clock.instant().minus(Duration.ofDays(3650))))
      throw ApiException.bad(
          "Choose a past interval with an end after its start, within ten years");
    a.id = id == null ? UUID.randomUUID() : id;
    a.status = "COMPLETED";
    fill(a, user, in);
    activities.saveAndFlush(a);
    db.update("delete from activity_segments where activity_id=? and user_id=?", a.id, user);
    segment(user, a.id, in.startedAt(), in.endedAt());
    return view(user, a.id);
  }

  @Transactional
  public View command(UUID user, UUID id, String action) {
    lock(user);
    Activity a = require(user, id);
    switch (action) {
      case "pause" -> {
        if (!a.status.equals("RUNNING"))
          throw ApiException.conflict("Only a running timer can be paused");
        close(user, id);
        a.status = "PAUSED";
      }
      case "resume" -> {
        if (!a.status.equals("PAUSED"))
          throw ApiException.conflict("Only a paused timer can be resumed");
        segment(user, id, clock.instant(), null);
        a.status = "RUNNING";
      }
      case "stop" -> {
        if (a.status.equals("COMPLETED")) throw ApiException.conflict("Timer has already stopped");
        if (a.status.equals("RUNNING")) close(user, id);
        a.status = "COMPLETED";
      }
      default -> throw ApiException.bad("Unknown timer action");
    }
    activities.saveAndFlush(a);
    return view(user, id);
  }

  private void segment(UUID user, UUID activity, Instant start, Instant end) {
    db.update(
        "insert into activity_segments(id,user_id,activity_id,started_at,ended_at)"
            + " values(?,?,?,?,?)",
        UUID.randomUUID(),
        user,
        activity,
        Timestamp.from(start),
        end == null ? null : Timestamp.from(end));
  }

  private void close(UUID user, UUID id) {
    db.update(
        "update activity_segments set ended_at=greatest(?,started_at+interval '1 microsecond')"
            + " where user_id=? and activity_id=? and ended_at is null",
        Timestamp.from(clock.instant()),
        user,
        id);
  }

  @Transactional
  public void delete(UUID user, UUID id) {
    lock(user);
    Activity a = require(user, id);
    if (!a.status.equals("COMPLETED"))
      throw ApiException.conflict("Stop your timer before deleting it");
    activities.delete(a);
    activities.flush();
  }

  private static final String SELECT =
      """
      select a.*,c.name category,c.color,min(s.started_at) started_at,
      case when a.status='RUNNING' then null else max(s.ended_at) end ended_at,
      coalesce(sum(extract(epoch from(coalesce(s.ended_at,now())-s.started_at))),0)::bigint seconds
      from activities a join categories c on c.id=a.category_id left join activity_segments s on s.activity_id=a.id
      """;

  private Instant currentInstant() {
    return clock.instant();
  }

  private final org.springframework.jdbc.core.RowMapper<View> mapper =
      (r, n) ->
          new View(
              r.getObject("id", UUID.class),
              r.getString("description"),
              r.getObject("category_id", UUID.class),
              r.getString("category"),
              r.getString("color"),
              r.getObject("goal_id", UUID.class),
              r.getString("notes"),
              r.getString("status"),
              r.getTimestamp("started_at") == null
                  ? null
                  : r.getTimestamp("started_at").toInstant(),
              r.getTimestamp("ended_at") == null ? null : r.getTimestamp("ended_at").toInstant(),
              r.getLong("seconds"),
              currentInstant());

  public View view(UUID user, UUID id) {
    return db
        .query(SELECT + "where a.user_id=? and a.id=? group by a.id,c.id", mapper, user, id)
        .stream()
        .findFirst()
        .orElseThrow(ApiException::missing);
  }

  public Optional<View> active(UUID user) {
    return db
        .query(
            SELECT + "where a.user_id=? and a.status in ('RUNNING','PAUSED') group by a.id,c.id",
            mapper,
            user)
        .stream()
        .findFirst();
  }

  public PageResult<View> list(
      UUID user, LocalDate from, LocalDate to, UUID category, int page, int size) {
    Rules.dates(from, to);
    page = PageResult.page(page);
    size = PageResult.size(size);
    ZoneId zone = ZoneId.of(users.findById(user).orElseThrow(ApiException::missing).timezone);
    var args =
        new ArrayList<Object>(
            List.of(
                user,
                Timestamp.from(to.plusDays(1).atStartOfDay(zone).toInstant()),
                Timestamp.from(from.atStartOfDay(zone).toInstant())));
    String where =
        "where a.user_id=? and exists(select 1 from activity_segments f where f.activity_id=a.id"
            + " and f.started_at<? and coalesce(f.ended_at,now())>?)";
    if (category != null) {
      where += " and a.category_id=?";
      args.add(category);
    }
    Long total =
        db.queryForObject("select count(*) from activities a " + where, Long.class, args.toArray());
    args.add(size);
    args.add(page * size);
    return new PageResult<>(
        db.query(
            SELECT
                + where
                + " group by a.id,c.id order by min(s.started_at) desc,a.id limit ? offset ?",
            mapper,
            args.toArray()),
        total == null ? 0 : total,
        page,
        size);
  }
}
