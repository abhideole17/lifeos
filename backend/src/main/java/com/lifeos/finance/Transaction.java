package com.lifeos.finance;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.UUID;

@Entity
@Table(name = "transactions")
public class Transaction {
  @Id public UUID id;
  public UUID userId;
  public String type;
  public BigDecimal amount;
  public UUID accountId;
  public UUID destinationId;
  public UUID categoryId;
  public UUID goalId;
  public String description;
  public String notes;
  public String paymentMethod;
  public LocalDate date;
  public UUID requestKey;
}
