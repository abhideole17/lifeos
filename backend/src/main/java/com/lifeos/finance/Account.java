package com.lifeos.finance;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.UUID;

@Entity
@Table(name = "accounts")
public class Account {
  @Id public UUID id;
  public UUID userId;
  public String name;
  public String type;

  @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.CHAR)
  @Column(length = 3)
  public String currency;

  public BigDecimal openingBalance;
}
