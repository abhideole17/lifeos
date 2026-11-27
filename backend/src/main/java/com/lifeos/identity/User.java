package com.lifeos.identity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "users")
public class User {
  @Id public UUID id;

  @Column(nullable = false)
  public String email;

  @Column(name = "password_hash", nullable = false)
  public String passwordHash;

  public String name;
  public String timezone;

  @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.CHAR)
  @Column(length = 3)
  public String currency;

  public String theme;

  protected User() {}

  public User(UUID id, String email, String passwordHash, String name) {
    this.id = id;
    this.email = email;
    this.passwordHash = passwordHash;
    this.name = name;
    timezone = "Asia/Kolkata";
    currency = "INR";
    theme = "system";
  }
}
