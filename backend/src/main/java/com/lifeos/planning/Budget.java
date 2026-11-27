package com.lifeos.planning;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.UUID;

@Entity
@Table(name = "budgets")
public class Budget {
  @Id public UUID id;
  public UUID userId;
  public String name;
  public UUID categoryId;
  public BigDecimal amount;

  @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.CHAR)
  @Column(length = 3)
  public String currency;

  public LocalDate startDate;
  public LocalDate endDate;
}
