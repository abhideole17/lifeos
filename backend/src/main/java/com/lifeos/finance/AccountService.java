package com.lifeos.finance;

import com.lifeos.common.*;
import jakarta.validation.constraints.*;
import java.math.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AccountService {
  private final AccountRepository accounts;
  private final JdbcTemplate db;

  public AccountService(AccountRepository accounts, JdbcTemplate db) {
    this.accounts = accounts;
    this.db = db;
  }

  public record Input(
      @NotBlank @Size(max = 80) String name,
      @NotBlank String type,
      @NotBlank String currency,
      @NotNull @Digits(integer = 17, fraction = 2) BigDecimal openingBalance) {}

  public record View(
      UUID id,
      String name,
      String type,
      String currency,
      BigDecimal openingBalance,
      BigDecimal balance) {}

  public List<View> list(UUID user) {
    return db.query(
        "select a.*,a.opening_balance+coalesce((select sum(l.amount) from ledger_entries l where"
            + " l.account_id=a.id and l.user_id=a.user_id),0) balance from accounts a where"
            + " a.user_id=? order by a.name",
        (r, n) ->
            new View(
                r.getObject("id", UUID.class),
                r.getString("name"),
                r.getString("type"),
                r.getString("currency"),
                r.getBigDecimal("opening_balance"),
                r.getBigDecimal("balance")),
        user);
  }

  public Account require(UUID id, UUID user) {
    return accounts.findByIdAndUserId(id, user).orElseThrow(ApiException::missing);
  }

  @Transactional
  public View save(UUID user, UUID id, Input in) {
    Rules.choice(in.type(), "CASH", "BANK", "SAVINGS", "CREDIT_CARD", "INVESTMENT");
    String currency = Rules.currency(in.currency());
    Account a = id == null ? new Account() : require(id, user);
    if (id != null
        && !a.currency.equals(currency)
        && Boolean.TRUE.equals(
            db.queryForObject(
                "select exists(select 1 from ledger_entries where account_id=?)",
                Boolean.class,
                id)))
      throw ApiException.conflict("Currency cannot change after an account has transactions");
    a.id = id == null ? UUID.randomUUID() : id;
    a.userId = user;
    a.name = in.name().strip();
    a.type = in.type();
    a.currency = currency;
    a.openingBalance = in.openingBalance();
    accounts.saveAndFlush(a);
    return list(user).stream().filter(v -> v.id().equals(a.id)).findFirst().orElseThrow();
  }

  @Transactional
  public void delete(UUID user, UUID id) {
    accounts.delete(require(id, user));
    accounts.flush();
  }
}
