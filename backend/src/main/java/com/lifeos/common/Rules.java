package com.lifeos.common;

import java.math.*;
import java.time.*;
import java.util.*;

public final class Rules {
  private Rules() {}

  public static BigDecimal money(BigDecimal value) {
    if (value == null || value.signum() <= 0 || value.precision() > 19 || value.scale() > 2)
      throw ApiException.bad("Amount must be positive with at most two decimal places");
    return value.setScale(2, RoundingMode.UNNECESSARY);
  }

  public static String currency(String value) {
    try {
      return Currency.getInstance(value.toUpperCase(Locale.ROOT)).getCurrencyCode();
    } catch (Exception e) {
      throw ApiException.bad("Use a valid ISO currency");
    }
  }

  public static String zone(String value) {
    try {
      return ZoneId.of(value).getId();
    } catch (Exception e) {
      throw ApiException.bad("Use a valid IANA timezone");
    }
  }

  public static void dates(LocalDate start, LocalDate end) {
    if (start == null || end == null || end.isBefore(start) || end.isAfter(start.plusYears(5)))
      throw ApiException.bad("Choose an ordered date range of five years or less");
  }

  public static void choice(String value, String... choices) {
    if (!Arrays.asList(choices).contains(value))
      throw ApiException.bad("Unsupported value: " + value);
  }
}
