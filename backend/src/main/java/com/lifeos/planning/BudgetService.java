package com.lifeos.planning;

import com.lifeos.catalog.CatalogService;
import com.lifeos.common.*;
import jakarta.validation.constraints.*;
import java.math.*;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BudgetService {
  private final BudgetRepository budgets;
  private final CatalogService catalog;
  private final JdbcTemplate db;

  public BudgetService(BudgetRepository budgets, CatalogService catalog, JdbcTemplate db) {
    this.budgets = budgets;
    this.catalog = catalog;
    this.db = db;
  }

  public record Input(
      @NotBlank @Size(max = 100) String name,
      UUID categoryId,
      @NotNull @DecimalMin("0.01") @Digits(integer = 17, fraction = 2) BigDecimal amount,
      @NotBlank String currency,
      @NotNull LocalDate startDate,
      @NotNull LocalDate endDate) {}

  public record View(
      UUID id,
      String name,
      UUID categoryId,
      String category,
      String color,
      BigDecimal amount,
      String currency,
      LocalDate startDate,
      LocalDate endDate,
      BigDecimal spent,
      BigDecimal previousSpent,
      BigDecimal remaining,
      boolean overspent,
      boolean nearLimit) {}

  public List<View> list(UUID user, LocalDate from, LocalDate to) {
    Rules.dates(from, to);
    return db.query(
        """
        select b.*,c.name category,c.color,
        coalesce((select sum(t.amount) from transactions t join accounts a on a.id=t.account_id where t.user_id=b.user_id and t.type='EXPENSE' and a.currency=b.currency and (b.category_id is null or t.category_id=b.category_id) and t.date between b.start_date and b.end_date),0) spent,
        coalesce((select sum(t.amount) from transactions t join accounts a on a.id=t.account_id where t.user_id=b.user_id and t.type='EXPENSE' and a.currency=b.currency and (b.category_id is null or t.category_id=b.category_id) and t.date between b.start_date-(b.end_date-b.start_date+1) and b.start_date-1),0) previous_spent
        from budgets b left join categories c on c.id=b.category_id where b.user_id=? and b.start_date<=? and b.end_date>=? order by b.start_date desc,b.name
        """,
        (r, n) -> {
          BigDecimal amount = r.getBigDecimal("amount"), spent = r.getBigDecimal("spent");
          return new View(
              r.getObject("id", UUID.class),
              r.getString("name"),
              r.getObject("category_id", UUID.class),
              r.getString("category"),
              r.getString("color"),
              amount,
              r.getString("currency"),
              r.getObject("start_date", LocalDate.class),
              r.getObject("end_date", LocalDate.class),
              spent,
              r.getBigDecimal("previous_spent"),
              amount.subtract(spent),
              spent.compareTo(amount) > 0,
              spent.compareTo(amount.multiply(new BigDecimal("0.8"))) >= 0);
        },
        user,
        to,
        from);
  }

  @Transactional
  public UUID save(UUID user, UUID id, Input in) {
    Rules.dates(in.startDate(), in.endDate());
    Rules.money(in.amount());
    if (in.categoryId() != null) catalog.require(in.categoryId(), user, "EXPENSE");
    Budget b =
        id == null
            ? new Budget()
            : budgets.findByIdAndUserId(id, user).orElseThrow(ApiException::missing);
    b.id = id == null ? UUID.randomUUID() : id;
    b.userId = user;
    b.name = in.name().strip();
    b.categoryId = in.categoryId();
    b.amount = in.amount();
    b.currency = Rules.currency(in.currency());
    b.startDate = in.startDate();
    b.endDate = in.endDate();
    return budgets.save(b).id;
  }

  @Transactional
  public void delete(UUID user, UUID id) {
    budgets.delete(budgets.findByIdAndUserId(id, user).orElseThrow(ApiException::missing));
    budgets.flush();
  }
}
