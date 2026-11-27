package com.lifeos.planning;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.UUID;

@Entity
@Table(name = "goals")
public class Goal {
  @Id public UUID id;
  public UUID userId;
  public String name;
  public String description;
  public String type;
  public BigDecimal target;
  public BigDecimal progress;
  public String unit;
  public LocalDate startDate;
  public LocalDate targetDate;
  public String status;
}
