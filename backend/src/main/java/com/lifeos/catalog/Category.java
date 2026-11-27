package com.lifeos.catalog;

import jakarta.persistence.*;
import java.time.*;
import java.util.UUID;

@Entity
@Table(name = "categories")
public class Category {
  @Id public UUID id;
  public UUID userId;
  public String name;
  public String kind;
  public String color;
}
