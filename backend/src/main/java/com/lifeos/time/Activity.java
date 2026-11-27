package com.lifeos.time;

import jakarta.persistence.*;
import java.time.*;
import java.util.UUID;

@Entity
@Table(name = "activities")
public class Activity {
  @Id public UUID id;
  public UUID userId;
  public UUID categoryId;
  public UUID goalId;
  public String description;
  public String notes;
  public String status;
}
