package com.lifeos.analytics;

import com.lifeos.common.*;
import com.lifeos.finance.AccountService;
import com.lifeos.identity.*;
import java.math.*;
import java.sql.Timestamp;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AnalyticsService {
  private final JdbcTemplate db;
  private final AuthService auth;
  private final AccountService accounts;
  private final Clock clock;

  public AnalyticsService(JdbcTemplate db, AuthService auth, AccountService accounts, Clock clock) {
    this.db = db;
    this.auth = auth;
    this.accounts = accounts;
    this.clock = clock;
  }

  @Transactional(
      readOnly = true,
      isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
  public Map<String, Object> summary(
      UUID user, LocalDate from, LocalDate to, String requestedCurrency) {
    Rules.dates(from, to);
    if (to.isAfter(from.plusDays(365)))
      throw ApiException.bad("Analytics supports up to 366 days per report");
    var profile = auth.require(user);
    String currency =
        Rules.currency(requestedCurrency == null ? profile.currency : requestedCurrency);
    ZoneId zone = ZoneId.of(profile.timezone);
    Instant start = from.atStartOfDay(zone).toInstant();
    Instant end = to.plusDays(1).atStartOfDay(zone).toInstant();
    Instant clippedEnd = end.isAfter(clock.instant()) ? clock.instant() : end;
    long elapsed = Math.max(0, Duration.between(start, clippedEnd).getSeconds());
    var result = new LinkedHashMap<String, Object>();
    result.put("from", from);
    result.put("to", to);
    result.put("currency", currency);
    result.put("timezone", profile.timezone);
    Map<String, Object> financial = financial(user, from, to, currency);
    result.put("financial", financial);
    long days = java.time.temporal.ChronoUnit.DAYS.between(from, to) + 1;
    result.put(
        "previousFinancial", financial(user, from.minusDays(days), from.minusDays(1), currency));
    List<AccountService.View> accountViews = accounts.list(user);
    BigDecimal balance = BigDecimal.ZERO;
    BigDecimal debt = BigDecimal.ZERO;
    for (var a : accountViews)
      if (a.currency().equals(currency)) {
        balance = balance.add(a.balance());
        if (a.type().equals("CREDIT_CARD") && a.balance().signum() < 0)
          debt = debt.subtract(a.balance());
      }
    result.put("balance", balance);
    result.put("debt", debt);
    var categories =
        db.queryForList(
            """
            select c.id,c.name,c.color,coalesce(sum(extract(epoch from(least(coalesce(s.ended_at,now()),?)-greatest(s.started_at,?)))),0)::bigint seconds
            from activity_segments s join activities a on a.id=s.activity_id join categories c on c.id=a.category_id
            where s.user_id=? and s.started_at<? and coalesce(s.ended_at,now())>? group by c.id order by seconds desc
            """,
            Timestamp.from(clippedEnd),
            Timestamp.from(start),
            user,
            Timestamp.from(clippedEnd),
            Timestamp.from(start));
    result.put("timeCategories", categories);
    long tracked =
        categories.stream().mapToLong(c -> ((Number) c.get("seconds")).longValue()).sum();
    result.put("trackedSeconds", tracked);
    result.put("untrackedSeconds", Math.max(0, elapsed - tracked));
    result.put(
        "dailyTime",
        db.queryForList(
            """
            with days as(select d::date as day from generate_series(?::date,?::date,interval '1 day') d)
            select d.day,coalesce(sum(extract(epoch from(least(coalesce(s.ended_at,now()),(d.day+1)::timestamp at time zone ?,now())-greatest(s.started_at,d.day::timestamp at time zone ?)))),0)::bigint seconds
            from days d left join activity_segments s on s.user_id=? and s.started_at<least((d.day+1)::timestamp at time zone ?,now()) and coalesce(s.ended_at,now())>d.day::timestamp at time zone ?
            group by d.day order by d.day
            """,
            from,
            to,
            profile.timezone,
            profile.timezone,
            user,
            profile.timezone,
            profile.timezone));
    result.put(
        "dailyFinance",
        db.queryForList(
            """
            select t.date,sum(case when t.type='INCOME' then t.amount else 0 end) income,sum(case when t.type='EXPENSE' then t.amount else 0 end) expenses
            from transactions t join accounts a on a.id=t.account_id where t.user_id=? and t.date between ? and ? and a.currency=? and t.type<>'TRANSFER' group by t.date order by t.date
            """,
            user,
            from,
            to,
            currency));
    result.put(
        "spendingCategories",
        db.queryForList(
            """
            select c.name,c.color,sum(t.amount) amount,count(*) count from transactions t join accounts a on a.id=t.account_id join categories c on c.id=t.category_id
            where t.user_id=? and t.type='EXPENSE' and t.date between ? and ? and a.currency=? group by c.id order by amount desc
            """,
            user,
            from,
            to,
            currency));
    result.put(
        "goalAllocation",
        db.queryForList(
            """
            select g.id,g.name,g.type,g.target,g.progress,g.unit,
            coalesce((select sum(extract(epoch from(least(coalesce(s.ended_at,now()),?)-greatest(s.started_at,?)))) from activity_segments s join activities a on a.id=s.activity_id where a.goal_id=g.id and s.started_at<? and coalesce(s.ended_at,now())>?),0)::bigint seconds,
            coalesce((select sum(t.amount) from transactions t join accounts a on a.id=t.account_id where t.goal_id=g.id and t.type='EXPENSE' and t.date between ? and ? and a.currency=?),0) spent
            from goals g where g.user_id=? order by g.target_date
            """,
            Timestamp.from(clippedEnd),
            Timestamp.from(start),
            Timestamp.from(clippedEnd),
            Timestamp.from(start),
            from,
            to,
            currency,
            user));
    result.put(
        "recurringExpenses",
        db.queryForList(
            """
            select t.description,count(*) occurrences,sum(t.amount) amount from transactions t join accounts a on a.id=t.account_id where t.user_id=? and t.type='EXPENSE' and a.currency=? and t.date between ? and ? group by t.description having count(distinct date_trunc('month',t.date))>1 order by amount desc limit 10
            """,
            user,
            currency,
            from,
            to));
    result.put(
        "timePlans",
        db.query(
            """
            select g.id,g.name,g.start_date,g.target_date,g.target*3600 planned_seconds,
            coalesce((select sum(extract(epoch from(least(coalesce(s.ended_at,now()),(g.target_date+1)::timestamp at time zone ?,now())-greatest(s.started_at,g.start_date::timestamp at time zone ?))))
            from activity_segments s join activities a on a.id=s.activity_id where a.goal_id=g.id
            and s.started_at<least((g.target_date+1)::timestamp at time zone ?,now()) and coalesce(s.ended_at,now())>g.start_date::timestamp at time zone ?),0)::bigint actual_seconds
            from goals g where g.user_id=? and g.type='PRODUCTIVITY' and lower(g.unit)='hours' and g.start_date<=? and g.target_date>=? order by g.target_date
            """,
            (r, n) ->
                new TimePlan(
                    r.getObject("id", UUID.class),
                    r.getString("name"),
                    r.getObject("start_date", LocalDate.class),
                    r.getObject("target_date", LocalDate.class),
                    r.getBigDecimal("planned_seconds"),
                    r.getLong("actual_seconds")),
            profile.timezone,
            profile.timezone,
            profile.timezone,
            profile.timezone,
            user,
            to,
            from));
    result.put("serverTime", clock.instant());
    return result;
  }

  public record TimePlan(
      UUID id,
      String name,
      LocalDate startDate,
      LocalDate targetDate,
      BigDecimal plannedSeconds,
      long actualSeconds) {}

  private Map<String, Object> financial(UUID user, LocalDate from, LocalDate to, String currency) {
    return db.queryForMap(
        """
        select coalesce(sum(case when t.type='INCOME' then t.amount else 0 end),0) income,
        coalesce(sum(case when t.type='EXPENSE' then t.amount else 0 end),0) expenses,
        coalesce(sum(case when t.type='INCOME' then t.amount when t.type='EXPENSE' then -t.amount else 0 end),0) savings,
        count(*) filter(where t.type<>'TRANSFER') count from transactions t join accounts a on a.id=t.account_id
        where t.user_id=? and t.date between ? and ? and a.currency=?
        """,
        user,
        from,
        to,
        currency);
  }
}
