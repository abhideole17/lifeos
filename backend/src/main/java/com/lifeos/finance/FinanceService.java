package com.lifeos.finance;

import com.lifeos.catalog.CatalogService;
import com.lifeos.common.*;
import com.lifeos.identity.UserRepository;
import com.lifeos.planning.GoalRepository;
import jakarta.validation.constraints.*;
import java.math.*;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class FinanceService {
  private final TransactionRepository transactions;
  private final AccountService accounts;
  private final CatalogService catalog;
  private final GoalRepository goals;
  private final JdbcTemplate db;
  private final UserRepository users;

  public FinanceService(
      TransactionRepository transactions,
      AccountService accounts,
      CatalogService catalog,
      GoalRepository goals,
      JdbcTemplate db,
      UserRepository users) {
    this.transactions = transactions;
    this.accounts = accounts;
    this.catalog = catalog;
    this.goals = goals;
    this.db = db;
    this.users = users;
  }

  public record Input(
      @NotBlank String type,
      @NotNull @DecimalMin("0.01") @Digits(integer = 17, fraction = 2) BigDecimal amount,
      @NotNull UUID accountId,
      UUID destinationId,
      UUID categoryId,
      UUID goalId,
      @NotBlank @Size(max = 160) String description,
      @Size(max = 2000) String notes,
      @NotBlank @Size(max = 30) String paymentMethod,
      @NotNull LocalDate date,
      @NotNull UUID requestKey) {}

  public record View(
      UUID id,
      String type,
      BigDecimal amount,
      UUID accountId,
      String account,
      String currency,
      UUID destinationId,
      String destination,
      UUID categoryId,
      String category,
      String color,
      UUID goalId,
      String description,
      String notes,
      String paymentMethod,
      LocalDate date,
      UUID requestKey) {}

  @Transactional
  public View save(UUID user, UUID id, Input in) {
    users.lockById(user).orElseThrow(ApiException::missing);
    Rules.choice(in.type(), "INCOME", "EXPENSE", "TRANSFER");
    Rules.money(in.amount());
    if (in.date().isAfter(LocalDate.now(ZoneOffset.UTC).plusDays(1)))
      throw ApiException.bad("Future transactions are not supported; record them when they occur");
    Account account = accounts.require(in.accountId(), user);
    if (in.type().equals("TRANSFER")) {
      if (in.destinationId() == null || in.destinationId().equals(in.accountId()))
        throw ApiException.bad("Choose a different destination account");
      Account destination = accounts.require(in.destinationId(), user);
      if (!account.currency.equals(destination.currency))
        throw ApiException.bad("Transfers require matching currencies");
      if (in.categoryId() != null)
        throw ApiException.bad("Transfers do not have income or expense categories");
    } else {
      if (in.destinationId() != null) throw ApiException.bad("Only transfers have a destination");
      if (in.categoryId() == null) throw ApiException.bad("Choose a category");
      catalog.require(in.categoryId(), user, in.type());
    }
    if (in.goalId() != null)
      goals.findByIdAndUserId(in.goalId(), user).orElseThrow(ApiException::missing);
    if (id == null) {
      var previous = transactions.findByUserIdAndRequestKey(user, in.requestKey());
      if (previous.isPresent()) {
        var p = previous.get();
        if (!same(p, in))
          throw ApiException.conflict("Request key already belongs to another transaction");
        return view(user, p.id);
      }
    }
    Transaction t =
        id == null
            ? new Transaction()
            : transactions.findByIdAndUserId(id, user).orElseThrow(ApiException::missing);
    t.id = id == null ? UUID.randomUUID() : id;
    t.userId = user;
    t.type = in.type();
    t.amount = in.amount();
    t.accountId = in.accountId();
    t.destinationId = in.destinationId();
    t.categoryId = in.categoryId();
    t.goalId = in.goalId();
    t.description = in.description().strip();
    t.notes = in.notes() == null ? "" : in.notes();
    t.paymentMethod = in.paymentMethod();
    t.date = in.date();
    if (id == null) t.requestKey = in.requestKey();
    transactions.saveAndFlush(t);
    db.update("delete from ledger_entries where transaction_id=? and user_id=?", t.id, user);
    entry(user, t.id, t.accountId, t.type.equals("INCOME") ? t.amount : t.amount.negate());
    if (t.type.equals("TRANSFER")) entry(user, t.id, t.destinationId, t.amount);
    return view(user, t.id);
  }

  private boolean same(Transaction t, Input in) {
    return t.type.equals(in.type())
        && t.amount.compareTo(in.amount()) == 0
        && t.accountId.equals(in.accountId())
        && Objects.equals(t.destinationId, in.destinationId())
        && Objects.equals(t.categoryId, in.categoryId())
        && Objects.equals(t.goalId, in.goalId())
        && t.description.equals(in.description().strip())
        && t.notes.equals(in.notes() == null ? "" : in.notes())
        && t.paymentMethod.equals(in.paymentMethod())
        && t.date.equals(in.date());
  }

  private void entry(UUID user, UUID tx, UUID account, BigDecimal amount) {
    db.update(
        "insert into ledger_entries(id,user_id,transaction_id,account_id,amount) values(?,?,?,?,?)",
        UUID.randomUUID(),
        user,
        tx,
        account,
        amount);
  }

  @Transactional
  public void delete(UUID user, UUID id) {
    users.lockById(user).orElseThrow(ApiException::missing);
    transactions.delete(
        transactions.findByIdAndUserId(id, user).orElseThrow(ApiException::missing));
    transactions.flush();
  }

  private static final String SELECT =
      "select t.*,a.name account,a.currency,d.name destination,c.name category,c.color from"
          + " transactions t join accounts a on a.id=t.account_id left join accounts d on"
          + " d.id=t.destination_id left join categories c on c.id=t.category_id ";
  private final org.springframework.jdbc.core.RowMapper<View> mapper =
      (r, n) ->
          new View(
              r.getObject("id", UUID.class),
              r.getString("type"),
              r.getBigDecimal("amount"),
              r.getObject("account_id", UUID.class),
              r.getString("account"),
              r.getString("currency"),
              r.getObject("destination_id", UUID.class),
              r.getString("destination"),
              r.getObject("category_id", UUID.class),
              r.getString("category"),
              r.getString("color"),
              r.getObject("goal_id", UUID.class),
              r.getString("description"),
              r.getString("notes"),
              r.getString("payment_method"),
              r.getObject("date", LocalDate.class),
              r.getObject("request_key", UUID.class));

  public View view(UUID user, UUID id) {
    return db.query(SELECT + "where t.user_id=? and t.id=?", mapper, user, id).stream()
        .findFirst()
        .orElseThrow(ApiException::missing);
  }

  public PageResult<View> list(
      UUID user,
      LocalDate from,
      LocalDate to,
      String type,
      UUID category,
      String query,
      int page,
      int size,
      String sort) {
    Rules.dates(from, to);
    page = PageResult.page(page);
    size = PageResult.size(size);
    String where = "where t.user_id=? and t.date between ? and ?";
    var args = new ArrayList<Object>(List.of(user, from, to));
    if (type != null && !type.isBlank()) {
      Rules.choice(type, "INCOME", "EXPENSE", "TRANSFER");
      where += " and t.type=?";
      args.add(type);
    }
    if (category != null) {
      where += " and t.category_id=?";
      args.add(category);
    }
    if (query != null && !query.isBlank()) {
      if (query.length() > 160) throw ApiException.bad("Search is too long");
      where += " and (t.description ilike ? escape '\\' or t.notes ilike ? escape '\\')";
      String escaped =
          "%" + query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
      args.add(escaped);
      args.add(escaped);
    }
    Long total =
        db.queryForObject(
            "select count(*) from transactions t " + where, Long.class, args.toArray());
    String order = "oldest".equals(sort) ? "asc" : "desc";
    args.add(size);
    args.add(page * size);
    return new PageResult<>(
        db.query(
            SELECT
                + where
                + " order by t.date "
                + order
                + ",t.created_at "
                + order
                + ",t.id limit ? offset ?",
            mapper,
            args.toArray()),
        total == null ? 0 : total,
        page,
        size);
  }
}
